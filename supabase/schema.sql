-- شغّله مرة وحدة: Supabase → SQL Editor → New query → الصق → Run
create table if not exists app_config(key text primary key, value text not null);
alter table app_config enable row level security;          -- بدون policies = ممنوع من المتصفح
-- مفتاح المدير يتخزن مشفّر (bcrypt) باسم admin_key_hash. إذا عندك مفتاح قديم بنص صريح ينتقل تلقائياً هنا ويتحذف النص
do $$ declare k text; begin
  select value into k from app_config where key = 'admin_key';
  if k is not null and k <> 'CHANGE_ME' and not exists (select 1 from app_config where key = 'admin_key_hash') then
    insert into app_config values ('admin_key_hash', extensions.crypt(k, extensions.gen_salt('bf', 10)));
  end if;
  delete from app_config where key = 'admin_key';
end $$;
-- تثبيت جديد؟ اضبط المفتاح مرة وحدة (16 حرف عشوائي أو أكثر)، أو غيّره بعدين من الإعدادات بلوحة الإدارة:
--   insert into app_config values ('admin_key_hash', extensions.crypt('مفتاحك-الطويل', extensions.gen_salt('bf', 10))) on conflict (key) do update set value = excluded.value;

create table if not exists shops(
  id uuid primary key references auth.users on delete cascade,
  name text not null, whatsapp text not null unique, created_at timestamptz default now());

create table if not exists orders(
  id bigserial primary key, shop_id uuid not null references shops on delete cascade,
  type text not null, sph numeric(4,2) not null, cyl numeric(4,2) not null,
  add_pw numeric(4,2) not null default 0, qty int not null check (qty between 1 and 999),
  eye text check (eye in ('R','L')), note text check (length(note)<=200),
  status text not null default 'new', created_at timestamptz default now());

alter table shops enable row level security; alter table orders enable row level security;
drop policy if exists "own shop" on shops;
create policy "own shop" on shops for select to authenticated using (id = auth.uid());
drop policy if exists "own orders read" on orders;
create policy "own orders read" on orders for select to authenticated using (shop_id = auth.uid());
drop policy if exists "own orders add" on orders;
create policy "own orders add" on orders for insert to authenticated with check (shop_id = auth.uid());

-- ===== دخول الإدارة: جلسات مؤقتة + رتبتان (مدير / مشرف) + قفل المحاولات الخاطئة =====
-- المفتاح ما يرجع يمشي مع كل طلب: admin_login يبدّله بتوكن مؤقت (30 يوم، يتمدد مع الاستخدام) تنخزن بصمته فقط.
-- المدير: كل الصلاحيات. المشرف: متابعة الطلبات وإضافة/تعديل المحلات والطلبات فقط (بدون الحسابات، حذف/تعطيل المحل، حذف الطلبات، التبليغات، الإعدادات)
create table if not exists staff(
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  key_hash text not null, created_at timestamptz not null default now());
create table if not exists admin_sessions(
  h text primary key, role text not null check (role in ('admin','supervisor')), who text, sid uuid, exp timestamptz not null);
create table if not exists admin_fail(id bigserial primary key, ip text not null, at timestamptz not null default now());
alter table staff enable row level security; alter table admin_sessions enable row level security; alter table admin_fail enable row level security;
create index if not exists admin_fail_ip_idx on admin_fail(ip, at);
create index if not exists admin_sessions_exp_idx on admin_sessions(exp);

create or replace function _ip() returns text language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
                  nullif(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ''), ',', 1), ''), '?') $$;

create or replace function admin_login(p_key text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_ip text := _ip(); h text; t text; r record; v_role text; v_who text; v_sid uuid;
begin
  delete from admin_sessions where exp < now();
  delete from admin_fail where at < now() - interval '1 day';
  if (select count(*) from admin_fail where admin_fail.ip = v_ip and at > now() - interval '15 minutes') >= 8 then
    raise exception 'محاولات خاطئة كثيرة. انتظر 15 دقيقة وحاول مرة ثانية';
  end if;
  -- ما نفرض حد أدنى للطول هنا (حتى مفتاح قديم قصير يظل يشتغل بعد الترقية)؛ الحد الأدنى يُفرض عند تعيين مفتاح جديد
  if p_key is null or length(p_key) = 0 or length(p_key) > 200 then insert into admin_fail(ip) values (v_ip); return null; end if;
  select value into h from app_config where key = 'admin_key_hash';
  if h is not null and crypt(p_key, h) = h then v_role := 'admin'; v_who := 'المدير';
  else
    for r in select id, name, key_hash from staff loop
      if crypt(p_key, r.key_hash) = r.key_hash then v_role := 'supervisor'; v_who := r.name; v_sid := r.id; exit; end if;
    end loop;
  end if;
  if v_role is null then insert into admin_fail(ip) values (v_ip); return null; end if;   -- return مو raise: حتى تنحفظ المحاولة الخاطئة
  delete from admin_fail where admin_fail.ip = v_ip;
  t := encode(gen_random_bytes(24), 'hex');
  insert into admin_sessions(h, role, who, sid, exp) values (encode(digest(t, 'sha256'), 'hex'), v_role, v_who, v_sid, now() + interval '30 days');
  return jsonb_build_object('t', t, 'r', v_role, 'n', v_who);
end $$;

-- فحص الجلسة. _chk = أي موظف (مدير أو مشرف). _chk_admin = المدير فقط
create or replace function _chk(p_key text) returns void language plpgsql security definer set search_path = public, extensions as $$
declare s record; hh text := encode(digest(coalesce(p_key, ''), 'sha256'), 'hex');
begin
  select role, exp into s from admin_sessions where h = hh and exp > now();
  if not found then raise exception 'مفتاح الأدمن غلط أو انتهت الجلسة'; end if;
  if s.exp < now() + interval '29 days' then update admin_sessions set exp = now() + interval '30 days' where h = hh; end if;
end $$;
create or replace function _chk_admin(p_key text) returns void language plpgsql security definer set search_path = public, extensions as $$
declare s record; hh text := encode(digest(coalesce(p_key, ''), 'sha256'), 'hex');
begin
  select role, exp into s from admin_sessions where h = hh and exp > now();
  if not found then raise exception 'مفتاح الأدمن غلط أو انتهت الجلسة'; end if;
  if s.role <> 'admin' then raise exception 'هذا الإجراء للمدير فقط'; end if;
  if s.exp < now() + interval '29 days' then update admin_sessions set exp = now() + interval '30 days' where h = hh; end if;
end $$;
create or replace function admin_me(p_key text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s record;
begin
  select role, who into s from admin_sessions where h = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex') and exp > now();
  if not found then raise exception 'مفتاح الأدمن غلط أو انتهت الجلسة'; end if;
  return jsonb_build_object('r', s.role, 'n', s.who)
    || case when s.role = 'admin' then jsonb_build_object('approve', coalesce((select value from app_config where key = 'approve_new'), '0') = '1') else '{}'::jsonb end;
end $$;
create or replace function admin_logout(p_key text) returns void language sql security definer set search_path = public, extensions as $$
  delete from admin_sessions where h = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex'); $$;
revoke all on function _ip(), _chk(text), _chk_admin(text) from public, anon, authenticated;
grant execute on function admin_login(text), admin_me(text), admin_logout(text) to anon, authenticated;

create or replace function admin_add_shop(p_key text, p_id uuid, p_name text, p_whatsapp text) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); insert into shops(id,name,whatsapp) values(p_id,p_name,p_whatsapp); end $$;

create or replace function admin_reset_password(p_key text, p_whatsapp text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _chk(p_key);
  if length(coalesce(p_password, '')) < 6 then raise exception 'كلمة السر قصيرة'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')) where email = p_whatsapp || '@optic.shop' and id in (select id from shops);
  if not found then raise exception 'ما أكو حساب محل بهذا الرقم'; end if;   -- قبل: كانت تنجح بصمت بدون ما تغيّر شي
end $$;
grant execute on function admin_add_shop(text,uuid,text,text), admin_reset_password(text,text,text) to anon, authenticated;

-- تسجيل ذاتي: صاحب المحل ينشئ محله بنفسه (الرقم لازم يطابق إيميل حسابه)
drop policy if exists "self register" on shops;
create policy "self register" on shops for insert to authenticated
  with check (id = auth.uid() and (auth.jwt() ->> 'email') = whatsapp || '@optic.shop' and length(name) between 1 and 100);

-- حذف وتعديل محل (أدمن)
create or replace function admin_delete_shop(p_key text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk_admin(p_key); delete from auth.users where id = p_id; end $$;   -- يحذف المحل وطلباته تلقائياً

create or replace function admin_update_shop(p_key text, p_id uuid, p_name text, p_whatsapp text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  if length(trim(coalesce(p_name, ''))) = 0 or length(coalesce(p_whatsapp, '')) < 10 then raise exception 'بيانات غير صحيحة'; end if;
  update shops set name = trim(p_name), whatsapp = p_whatsapp where id = p_id;
  update auth.users set email = p_whatsapp || '@optic.shop' where id = p_id;
  begin
    update auth.identities set provider_id = p_whatsapp || '@optic.shop',
      identity_data = jsonb_set(identity_data, '{email}', to_jsonb(p_whatsapp || '@optic.shop')) where user_id = p_id and provider = 'email';
  exception when others then null; end;
end $$;
grant execute on function admin_delete_shop(text,uuid), admin_update_shop(text,uuid,text,text) to anon, authenticated;

-- صلاحيات الجداول للمستخدمين المسجلين (RLS يقيّد كل محل على بياناته)
grant usage on schema public to anon, authenticated;
-- المحل يكدر يدخل بس الأعمدة اللي تخصه (المعرّف والتاريخ والحالة تتحدد بالسيرفر)
revoke insert on shops from authenticated; revoke insert on orders from authenticated;
grant select on shops to authenticated; grant select on orders to authenticated;
grant insert (id, name, whatsapp) on shops to authenticated;
-- (صلاحية إدخال أعمدة الطلبات تنعطى تحت بعد ما تنضاف كل الأعمدة)
grant usage, select on sequence orders_id_seq to authenticated;

-- ===== مراجعة الطلبات: متوفر / غير متوفر (طلب بغداد) / تثبيت ===== --
alter table orders add column if not exists batch uuid not null default gen_random_uuid();
alter table orders add column if not exists updated_at timestamptz default now();
alter table orders drop constraint if exists orders_status_chk;
alter table orders add constraint orders_status_chk check (status in ('new','available','baghdad','confirmed','cancelled'));

-- admin_set_order_status: معرّفة تحت بقسم "النقص والإشعارات"

-- ===== لوحة الإدارة: تعطيل محل، إلغاء/حذف طلب، تفاصيل أكثر ===== --
alter table shops add column if not exists disabled boolean not null default false;
alter table orders add column if not exists admin_note text;

-- محور السلندر (AXIS) للبايفوكل وفري لوكس + النقص (كم عدسة ناقصة من السطر)
alter table orders add column if not exists axis smallint;
alter table orders drop constraint if exists orders_axis_chk;
alter table orders add constraint orders_axis_chk check (axis between 0 and 180);
-- طلب توصيل مباشر: daily = توصيل اليوم (مجاني)، second = التوصيل الثاني بعد العصر (3000 د.ع). null = بدون
alter table orders add column if not exists delivery text;
alter table orders add column if not exists edited_at timestamptz;   -- آخر تعديل من المحل (قبل مراجعة الإدارة)
alter table orders drop constraint if exists orders_delivery_chk;
alter table orders add constraint orders_delivery_chk check (delivery in ('daily','second'));
alter table orders add column if not exists color text;   -- لون العدسة اللاصقة
alter table orders drop constraint if exists orders_color_chk;
alter table orders add constraint orders_color_chk check (length(color) between 1 and 40);
alter table orders add column if not exists short_qty int not null default 0;
alter table orders drop constraint if exists orders_short_chk;
alter table orders add constraint orders_short_chk check (short_qty >= 0 and short_qty <= qty);

-- فحص الدرجات والنوع عند الإدخال فقط (نفس lib/lenses.js). ما يأثر على الطلبات القديمة أو تعديلات الأدمن
drop policy if exists "own orders add" on orders;
drop function if exists _rx_ok(text, numeric, numeric, numeric);
create or replace function _rx_ok(p_type text, p_sph numeric, p_cyl numeric, p_add numeric, p_axis int) returns boolean
language sql immutable as $$
  select p_type in ('multi','photo_multi','blocks_green','blocks_blue','photo_blocks_green','photo_blocks_blue','white_plastic','white_glass','photo_glass','blue_rise','photo_brown','polycarbonate','bifocal','freelux',
                    'cl_silver','cl_neo_cosmo','cl_freshlook','ac_spray','ac_solution','ac_cloth','ac_leather_case','ac_plastic_box','ac_chain','ac_cord','ac_kids_strap','ac_rg_blocks','ac_rg_filter','ac_rg_jangal')
     and p_sph between -20 and 20 and mod(p_sph * 4, 1) = 0
     and (left(p_type, 3) not in ('cl_','ac_') or p_cyl = 0) and (left(p_type, 3) <> 'ac_' or left(p_type, 6) = 'ac_rg_' or p_sph = 0)   -- لاصقة: SPH فقط. مستلزمات (ac_): عدد فقط. نظارة جاهزة (ac_rg_): SPH اختياري
     and p_cyl between -6 and 6 and mod(p_cyl * 4, 1) = 0
     and case when p_type in ('bifocal','freelux') then p_add between 1 and 3.5 and mod(p_add * 4, 1) = 0 else p_add = 0 end
     and case when p_type in ('bifocal','freelux','white_glass','blue_rise','photo_brown','polycarbonate') and p_cyl <> 0 then coalesce(p_axis between 0 and 180, false) else p_axis is null end
$$;

-- المحل المعطّل ما يقدر يرسل طلب، والطلب لازم يكون بدرجات صحيحة
create policy "own orders add" on orders for insert to authenticated
  with check (shop_id = auth.uid() and status = 'new' and admin_note is null and short_qty = 0
              and _rx_ok(type, sph, cyl, add_pw, axis) and (color is null or left(type, 3) = 'cl_')
              and not exists (select 1 from shops s where s.id = auth.uid() and s.disabled));

-- المحلات مع عدد طلبات كل محل وآخر طلب (محسوبة بالقاعدة، لأن اللوحة تحمّل آخر 30 يوم فقط)
drop function if exists admin_list_shops(text);
create function admin_list_shops(p_key text)
returns table(id uuid, name text, whatsapp text, created_at timestamptz, disabled boolean, orders bigint, last_order timestamptz)
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); return query
  select s.id,s.name,s.whatsapp,s.created_at,s.disabled,
         (select count(distinct o.batch) from orders o where o.shop_id = s.id), (select max(o.created_at) from orders o where o.shop_id = s.id)
  from shops s order by s.created_at desc; end $$;

-- الطلبات: آخر p_days يوم (null = كل السجل) + أي عدسة بعدها تنتظر (جديدة / بغداد).
-- p_since: فقط السطور اللي تغيّرت بعد هذا الوقت (مع دقيقة احتياط) حتى ما ينعاد تحميل كل شي
drop function if exists admin_list_orders(text);
drop function if exists admin_list_orders(text,int,timestamptz);
create function admin_list_orders(p_key text, p_days int default 30, p_since timestamptz default null)
returns table(id bigint, batch uuid, shop_id uuid, shop_name text, shop_whatsapp text, type text, sph numeric, cyl numeric,
              add_pw numeric, qty int, eye text, note text, status text, admin_note text, created_at timestamptz, axis smallint, short_qty int,
              updated_at timestamptz, delivery text, edited_at timestamptz, color text)
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  -- التحميل الكامل: كل العدسات اللي تنتظر قرار (جديدة/بغداد) بدون أي حد + آخر p_days يوم من الباقي (حد أقصى 3000 سطر).
  -- التحديث التدريجي (p_since): كل السطور اللي تغيّرت.
  return query select o.id,o.batch,o.shop_id,s.name,s.whatsapp,o.type,o.sph,o.cyl,o.add_pw,o.qty,o.eye,o.note,o.status,o.admin_note,o.created_at,o.axis,o.short_qty,o.updated_at,o.delivery,o.edited_at,o.color
    from (
      select * from orders where p_since is not null and orders.updated_at > p_since - interval '1 minute'
      union all
      select * from orders where p_since is null and orders.status in ('new','baghdad')
      union all
      (select * from orders where p_since is null and orders.status not in ('new','baghdad') and (p_days is null or orders.created_at >= now() - make_interval(days => p_days))
        order by orders.created_at desc limit 3000)
    ) o join shops s on s.id = o.shop_id
    order by o.created_at desc, o.id;
end $$;

create or replace function admin_set_shop_disabled(p_key text, p_id uuid, p_disabled boolean) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk_admin(p_key); update shops set disabled = p_disabled where id = p_id; end $$;

create or replace function admin_delete_orders(p_key text, p_ids bigint[]) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk_admin(p_key); delete from orders where id = any(p_ids); end $$;

grant execute on function admin_list_shops(text), admin_list_orders(text,int,timestamptz), admin_set_shop_disabled(text,uuid,boolean),
  admin_delete_orders(text,bigint[]) to anon, authenticated;

-- ملاحظة الطلب الكامل + ملاحظة السطر تنحفظ بنفس الخانة، فالحد 400 بدل 200
alter table orders drop constraint if exists orders_note_check;
alter table orders add constraint orders_note_check check (length(note) <= 400);

-- جدول المخزون القديم (أُلغي من التطبيق)
drop table if exists stock;

-- حذف الحساب من صاحب المحل نفسه: أُلغي. الحذف فقط من لوحة الإدارة (admin_delete_shop)
drop function if exists shop_delete_account();

-- ===== النقص والإشعارات: صندوق إشعارات + تبليغ للكل + Push (Firebase) ===== --
create table if not exists notices(
  id bigserial primary key,
  target text not null check (target in ('admin','shop','all')),   -- admin = المدير، shop = محل واحد، all = تبليغ لكل المحلات
  shop_id uuid references shops on delete cascade,
  title text not null check (length(title) between 1 and 120),
  body text check (length(body) <= 1000),
  created_at timestamptz default now(),
  pushed_at timestamptz);                                          -- وقت إرساله كإشعار للموبايل (يمنع التكرار)
create index if not exists notices_shop_idx on notices(shop_id, id desc);
alter table notices enable row level security;
drop policy if exists "my notices" on notices;
create policy "my notices" on notices for select to authenticated using (target = 'all' or (target = 'shop' and shop_id = auth.uid()));
grant select on notices to authenticated;

-- نص سطر العدسة (للإشعارات وتليغرام)
create or replace function _type_label(t text) returns text language sql immutable as $$
  select case t when 'photo_glass' then 'فوتو زجاج' when 'multi' then 'ملتي' when 'photo_multi' then 'فوتو ملتي'
    when 'blocks_blue' then 'بلوكات أزرق' when 'blocks_green' then 'بلوكات أخضر' when 'photo_blocks_blue' then 'فوتو بلوكات أزرق'
    when 'photo_blocks_green' then 'فوتو بلوكات أخضر' when 'bifocal' then 'بايفوكل' when 'freelux' then 'فري لوكس'
    when 'white_plastic' then 'بلاستيك أبيض'
    when 'white_glass' then 'زجاج أبيض' when 'blue_rise' then 'بلورايز' when 'photo_brown' then 'فوتو براون' when 'polycarbonate' then 'بولي كاربون'
    when 'cl_silver' then 'Silver' when 'cl_neo_cosmo' then 'Neo Cosmo' when 'cl_freshlook' then 'FreshLook'
    when 'ac_spray' then 'بخاخ تنظيف عدسات' when 'ac_solution' then 'محلول سائل' when 'ac_cloth' then 'قماش'
    when 'ac_leather_case' then 'أغلفة جلد' when 'ac_plastic_box' then 'علب بلاستيك'
    when 'ac_chain' then 'زنجيل' when 'ac_cord' then 'قيطان' when 'ac_kids_strap' then 'لاستيك طفل'
    when 'ac_rg_blocks' then 'نظارة جاهزة بلوكات' when 'ac_rg_filter' then 'نظارة جاهزة فلتر' when 'ac_rg_jangal' then 'نظارة جاهزة جنگال' else t end $$;
create or replace function _pw(n numeric) returns text language sql immutable as $$
  select case when n > 0 then '+' else '' end || to_char(n, 'FM990.00') $$;
create or replace function _rx_text(p_type text, p_sph numeric, p_cyl numeric, p_axis int, p_add numeric, p_qty int) returns text
language sql immutable as $$
  select _type_label(p_type) || case when left(p_type, 3) = 'ac_' and p_sph = 0 then '' else ' | SPH ' || _pw(p_sph) end || case when left(p_type, 3) in ('ac_','cl_') then '' else ' | CYL ' || _pw(p_cyl) end
    || case when p_axis is not null then ' | AX ' || p_axis else '' end
    || case when p_add > 0 then ' | ADD ' || _pw(p_add) else '' end || ' | ×' || p_qty $$;

-- إشعار للمدير عند وصول طلب جديد (مرة وحدة لكل إرسال، مو لكل سطر)
create or replace function orders_notice_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notices(target, title, body)
  select 'admin', 'طلب جديد من ' || s.name,
         count(*) || ' سطر' || coalesce(' · ' || sum(n.qty) filter (where left(n.type, 3) <> 'ac_') || ' عدسة', '') || coalesce(' · ' || sum(n.qty) filter (where left(n.type, 3) = 'ac_') || ' قطعة', '') ||
         coalesce(' · 🚚 ' || case max(n.delivery) when 'second' then 'توصيل بعد العصر (3000)' when 'daily' then 'توصيل اليوم' end, '')
    from nt n join shops s on s.id = n.shop_id group by s.name
   having not exists (select 1 from notices x where x.target = 'admin' and x.title = 'طلب جديد من ' || s.name and x.created_at > now() - interval '30 seconds');   -- يمنع الإغراق
  if random() < 0.02 then delete from notices where created_at < now() - interval '90 days'; end if;   -- تنظيف: أقدم من 90 يوم
  return null;
exception when others then return null;   -- فشل الإشعار ما يمنع حفظ الطلب
end $$;
drop trigger if exists orders_notice_new on orders;
create trigger orders_notice_new after insert on orders referencing new table as nt for each statement execute function orders_notice_new();

-- لما تخلص مراجعة كل أسطر الطلب: إشعار واحد للمحل بالملخص
-- كل طلب محل = قائمة وحدة. إشعار واحد للمحل بعد ما تكتمل مراجعة القائمة، وفقط إذا فيها سطر بغداد (تحتاج قرار).
-- إذا كلها متوفرة ما ينرسل شي. السطور الملغاة (وسببها) تدخل بنفس الإشعار
create or replace function _review_done(p_batches uuid[]) returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(batch), '{}') from (
    select batch from orders where batch = any(p_batches) group by batch
    having count(*) filter (where status = 'new') = 0 and count(*) filter (where status = 'baghdad') > 0) x;
$$;
create or replace function _notify_reviewed(p_batches uuid[]) returns void language sql security definer set search_path = public as $$
  insert into notices(target, shop_id, title, body)
  select 'shop', o.shop_id, 'تمت مراجعة طلبك',
    concat_ws(E'\n',
      concat_ws(' · ',
        case when count(*) filter (where o.status = 'available') > 0 then count(*) filter (where o.status = 'available') || ' متوفر' end,
        case when count(*) filter (where o.status = 'baghdad') > 0 then count(*) filter (where o.status = 'baghdad') || ' بغداد (تحتاج قرارك)' end,
        case when count(*) filter (where o.status = 'cancelled') > 0 then count(*) filter (where o.status = 'cancelled') || ' ملغاة' end),
      string_agg(case when o.status = 'cancelled' then 'ملغاة: ' || _rx_text(o.type, o.sph, o.cyl, o.axis, o.add_pw, o.qty) || coalesce(' | ' || o.color, '') || coalesce(' — ' || o.admin_note, '') end, E'\n' order by o.id))
  from orders o where o.batch in (select unnest(_review_done(p_batches)))   -- تُحسب مرة وحدة (داخل any() كانت تنعاد لكل سطر)
  group by o.batch, o.shop_id;
$$;

-- متوفر / بغداد لكل سطر. p_short = النقص (كم عدسة ناقصة، الباقي متوفر). بدونه = السطر كله ناقص
drop function if exists admin_set_order_status(text, bigint[], text);
drop function if exists admin_set_order_status(text, bigint[], text, int);
create or replace function admin_set_order_status(p_key text, p_ids bigint[], p_status text, p_short int default null, p_ver timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
declare b uuid[]; nb bigint[];
begin
  perform _chk(p_key);
  if p_status not in ('available','baghdad') then raise exception 'حالة غير صحيحة'; end if;
  perform 1 from orders where id = any(p_ids) order by id for update;   -- قفل مرتب: يمنع تكرار الإشعار عند ضغطتين متزامنتين ويمنع التشابك
  -- p_ver = وقت آخر تحديث شافته الواجهة: إذا تغيّر السطر بعدها (مثلاً المحل عدّله) نرفض حتى ما توافق على بيانات قديمة
  if p_ver is not null and exists (select 1 from orders where id = any(p_ids) and updated_at > p_ver + interval '1 second') then
    raise exception 'تغيّرت العدسة قبل شوي (المحل عدّلها). حدّث الصفحة وراجعها من جديد';
  end if;
  select array_agg(distinct batch) into b from orders where id = any(p_ids) and status = 'new';
  -- سطر تحوّل لبغداد بعد ما اكتملت مراجعة قائمته (مو أثناء المراجعة): إشعار واحد لكل طلب
  select array_agg(o.id) into nb from orders o where o.id = any(p_ids) and o.status = 'available' and p_status = 'baghdad'
     and not exists (select 1 from orders x where x.batch = o.batch and x.status = 'new');
  update orders set status = p_status, updated_at = now(),
         short_qty = case when p_status = 'baghdad'
                          then least(qty, greatest(1, coalesce(p_short, case when status = 'baghdad' and short_qty > 0 then short_qty else qty end)))
                          else 0 end
   where id = any(p_ids) and status in ('new','available','baghdad');
  perform _notify_reviewed(coalesce(b, '{}'));
  insert into notices(target, shop_id, title, body)
  select 'shop', shop_id, 'عدسة تحتاج قرارك (بغداد)', string_agg(_rx_text(type, sph, cyl, axis, add_pw, qty) || coalesce(' | ' || color, '') || case when short_qty < qty then ' (النقص ' || short_qty || ')' else '' end, E'\n' order by id)
    from orders where id = any(coalesce(nb, '{}')) group by batch, shop_id;
end $$;

create or replace function admin_cancel_orders(p_key text, p_ids bigint[], p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare b uuid[]; done uuid[]; n text := nullif(left(trim(coalesce(p_note,'')), 200), '');
begin
  perform _chk(p_key);
  perform 1 from orders where id = any(p_ids) order by id for update;
  select array_agg(distinct batch) into b from orders where id = any(p_ids) and status = 'new';
  update orders set status = 'cancelled', admin_note = n, updated_at = now()
   where id = any(p_ids) and status in ('new','available','baghdad','confirmed');
  done := _review_done(coalesce(b, '{}'));   -- طلبات اكتملت بهذا الإلغاء وفيها بغداد: الإلغاء يدخل بإشعار المراجعة الواحد
  insert into notices(target, shop_id, title, body)
  select 'shop', shop_id, 'أُلغيت عدسات من طلبك', string_agg(_rx_text(type, sph, cyl, axis, add_pw, qty) || coalesce(' | ' || color, ''), E'\n') || coalesce(E'\nالسبب: ' || n, '')
    from orders where id = any(p_ids) and status = 'cancelled' and not (batch = any(done)) group by shop_id;
  perform _notify_reviewed(done);
end $$;

-- قرار المحل على سطر بغداد: تثبيت = يطلب النقص من بغداد. إلغاء = يلغي النقص فقط (والمتوفر يبقى)، أو السطر كله إذا كله ناقص
create or replace function shop_answer_order(p_id bigint, p_confirm boolean) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; nm text; sh int;
begin
  select * into o from orders where id = p_id and shop_id = auth.uid() and status = 'baghdad' for update;
  if not found or exists (select 1 from shops s where s.id = auth.uid() and s.disabled) then raise exception 'لا يمكن تعديل هذا الطلب'; end if;
  sh := case when o.short_qty > 0 then o.short_qty else o.qty end;
  if p_confirm then
    update orders set status = 'confirmed', updated_at = now() where id = p_id;
  elsif sh < o.qty then
    update orders set qty = qty - sh, short_qty = 0, status = 'available', updated_at = now(),
           admin_note = concat_ws(' | ', admin_note, 'أُلغي النقص: ' || sh) where id = p_id;
  else
    update orders set status = 'cancelled', updated_at = now() where id = p_id;
  end if;
  select name into nm from shops where id = auth.uid();
  insert into notices(target, title, body) values ('admin',
    nm || case when p_confirm then ' ثبّت طلب بغداد' else ' ألغى طلب بغداد' end,
    _rx_text(o.type, o.sph, o.cyl, o.axis, o.add_pw, o.qty) || coalesce(' | ' || o.color, '') || case when sh < o.qty then ' (النقص ' || sh || ')' else '' end);
end $$;

-- تبليغ لكل المحلات + صندوق إشعارات المدير
create or replace function admin_broadcast(p_key text, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk_admin(p_key);
  if length(trim(coalesce(p_title,''))) = 0 then raise exception 'اكتب عنوان التبليغ'; end if;
  insert into notices(target, title, body) values ('all', left(trim(p_title), 120), nullif(left(trim(coalesce(p_body,'')), 1000), ''));
end $$;
drop function if exists admin_list_notices(text);
create function admin_list_notices(p_key text) returns setof notices
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); return query select * from notices where target in ('admin','all') order by id desc limit 100; end $$;
create or replace function admin_delete_notice(p_key text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk_admin(p_key); delete from notices where id = p_id and target in ('admin','all'); end $$;

grant execute on function admin_set_order_status(text,bigint[],text,int,timestamptz), admin_cancel_orders(text,bigint[],text),
  admin_broadcast(text,text,text), admin_list_notices(text), admin_delete_notice(text,bigint) to anon, authenticated;
revoke execute on function shop_answer_order(bigint,boolean) from public, anon;
grant execute on function shop_answer_order(bigint,boolean) to authenticated;
revoke all on function _notify_reviewed(uuid[]), _review_done(uuid[]) from public, anon, authenticated;

-- أجهزة الموبايل اللي توصلها الإشعارات (توكن Firebase). ما يوصلها المتصفح إلا عبر الدوال
create table if not exists push_tokens(
  token text primary key check (length(token) <= 4096),
  shop_id uuid references shops on delete cascade,
  is_admin boolean not null default false,
  platform text,
  updated_at timestamptz default now());
alter table push_tokens enable row level security;

-- نغمة التنبيه المختارة بالجهاز (1-5): السيرفر يرسل للقناة المناسبة (orders_t1 ... orders_t5)
alter table push_tokens add column if not exists tone smallint not null default 1;
alter table push_tokens drop constraint if exists push_tokens_tone_chk;
alter table push_tokens add constraint push_tokens_tone_chk check (tone between 1 and 5);

-- الجهاز مربوط بالمشرف: حذف المشرف يشيل جهازه، فما تبقى توصله إشعارات الطلبات بعد حذفه
alter table push_tokens add column if not exists staff_id uuid references staff on delete cascade;

drop function if exists save_push_token(text,text);
drop function if exists admin_save_push_token(text,text,text);
create or replace function save_push_token(p_token text, p_platform text, p_tone int default 1) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from shops where id = auth.uid()) then raise exception 'سجّل دخول أولاً'; end if;
  if p_token is null or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9:_.-]+$' then raise exception 'توكن الجهاز غير صالح'; end if;
  insert into push_tokens(token, shop_id, is_admin, platform, tone) values (p_token, auth.uid(), false, left(p_platform, 20), least(5, greatest(1, coalesce(p_tone, 1))))
  on conflict (token) do update set shop_id = excluded.shop_id, is_admin = false, staff_id = null, platform = excluded.platform, tone = excluded.tone, updated_at = now();
end $$;
create or replace function admin_save_push_token(p_key text, p_token text, p_platform text, p_tone int default 1) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_sid uuid;
begin
  perform _chk(p_key);
  select sid into v_sid from admin_sessions where h = encode(digest(p_key, 'sha256'), 'hex');
  if p_token is null or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9:_.-]+$' then raise exception 'توكن الجهاز غير صالح'; end if;
  insert into push_tokens(token, shop_id, is_admin, staff_id, platform, tone) values (p_token, null, true, v_sid, left(p_platform, 20), least(5, greatest(1, coalesce(p_tone, 1))))
  on conflict (token) do update set shop_id = null, is_admin = true, staff_id = excluded.staff_id, platform = excluded.platform, tone = excluded.tone, updated_at = now();
end $$;
create or replace function drop_push_token(p_token text) returns void
language sql security definer set search_path = public as $$ delete from push_tokens where token = p_token; $$;
revoke execute on function save_push_token(text,text,int) from public, anon;
grant execute on function save_push_token(text,text,int) to authenticated;
grant execute on function admin_save_push_token(text,text,text,int), drop_push_token(text) to anon, authenticated;

-- دالة push (Edge Function) تدخل بدور service_role: تحتاج صلاحيات صريحة على الجدولين (حجز الإشعار + قراءة وحذف التوكنات)
do $$ begin
  grant usage on schema public to service_role;
  grant select, update on notices to service_role;
  grant select, delete on push_tokens to service_role;
exception when undefined_object then null; end $$;

-- ===== إشعارات الويب (آيفون من الشاشة الرئيسية + المتصفحات) =====
-- كل جهاز = عنوان (endpoint) من شركة المتصفح + مفتاحين للتشفير. ما يوصلها المتصفح إلا عبر الدوال
create table if not exists web_push(
  endpoint text primary key, p256dh text not null, auth text not null,
  shop_id uuid references shops on delete cascade, is_admin boolean not null default false,
  staff_id uuid references staff on delete cascade, updated_at timestamptz not null default now());
create index if not exists web_push_shop_idx on web_push(shop_id);
alter table web_push enable row level security;
-- مفتاح التوقيع (VAPID): دالة push تولّده وحدها أول مرة، وما يطلع منه للمتصفح غير الجزء العام
create table if not exists vapid(id int primary key default 1 check (id = 1), pub text not null, priv text not null);
alter table vapid enable row level security;
do $$ begin
  grant select, delete on web_push to service_role; grant select, insert on vapid to service_role;
exception when undefined_object then null; end $$;

create or replace function _save_web(p_endpoint text, p_p256dh text, p_auth text, p_shop uuid, p_admin boolean, p_staff uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- فقط خدمات الإشعارات المعروفة (Apple / Google / Mozilla / Microsoft): دالة push ترسل لهذا العنوان، فما نقبل أي رابط
  if p_endpoint is null or length(p_endpoint) > 1500 or p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/[A-Za-z0-9_.:/?=&%~+-]+$'
     or coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'بيانات الجهاز غير صالحة'; end if;
  insert into web_push(endpoint, p256dh, auth, shop_id, is_admin, staff_id) values (p_endpoint, p_p256dh, p_auth, p_shop, p_admin, p_staff)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, shop_id = excluded.shop_id, is_admin = excluded.is_admin, staff_id = excluded.staff_id, updated_at = now();
  delete from web_push where endpoint in (select endpoint from web_push where is_admin = p_admin and shop_id is not distinct from p_shop order by updated_at desc offset case when p_admin then 60 else 10 end);   -- حد الأجهزة
end $$;
create or replace function save_web_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from shops where id = auth.uid()) then raise exception 'سجّل دخول أولاً'; end if;
  perform _save_web(p_endpoint, p_p256dh, p_auth, auth.uid(), false, null);
end $$;
create or replace function admin_save_web_push(p_key text, p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _chk(p_key);
  perform _save_web(p_endpoint, p_p256dh, p_auth, null, true, (select sid from admin_sessions where h = encode(digest(p_key, 'sha256'), 'hex')));
end $$;
create or replace function drop_web_push(p_endpoint text) returns void
language sql security definer set search_path = public as $$ delete from web_push where endpoint = p_endpoint; $$;
-- المفتاح العام للمتصفح. إذا بعده ما متولّد يطلب من دالة push تولّده (مرة كل 20 ثانية كحد أقصى) ويرجع null، والواجهة تعيد المحاولة
create or replace function web_push_key() returns text language plpgsql security definer set search_path = public as $$
declare k text; u text; sec text; n int;
begin
  select pub into k from vapid; if k is not null then return k; end if;
  insert into app_config values ('vapid_at', now()::text) on conflict (key) do update set value = excluded.value where app_config.value::timestamptz < now() - interval '20 seconds';
  get diagnostics n = row_count;
  if n > 0 then
    select value into u from app_config where key = 'push_url'; select value into sec from app_config where key = 'push_secret';
    begin
      execute 'select net.http_post(url := $1, body := $2, headers := $3)' using u, '{"init":true}'::jsonb, jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', coalesce(sec, ''));
    exception when others then null; end;
  end if;
  return null;
end $$;
revoke all on function _save_web(text,text,text,uuid,boolean,uuid), save_web_push(text,text,text) from public, anon, authenticated;
revoke all on function admin_save_web_push(text,text,text,text), drop_web_push(text), web_push_key() from public;
grant execute on function save_web_push(text,text,text) to authenticated;
grant execute on function admin_save_web_push(text,text,text,text), drop_web_push(text), web_push_key() to anon, authenticated;

-- كل إشعار جديد يروح لدالة push (Supabase Edge Function) اللي ترسله لـ Firebase
do $$ begin create extension if not exists pg_net with schema extensions;
exception when others then raise notice 'pg_net غير متوفر: إشعارات الموبايل متوقفة (الإشعارات داخل التطبيق تشتغل)'; end $$;
insert into app_config values ('push_url', 'https://cjlldaxivdigaracqeel.supabase.co/functions/v1/push') on conflict (key) do nothing;
-- سر مشترك بين القاعدة ودالة push (الدالة ترفض أي استدعاء بدونه). انسخ قيمته لسر الدالة PUSH_SECRET: select value from app_config where key='push_secret';
insert into app_config values ('push_secret', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
create or replace function notices_push() returns trigger language plpgsql security definer set search_path = public as $$
declare u text; ids jsonb; sec text;
begin
  select value into u from app_config where key = 'push_url';
  select value into sec from app_config where key = 'push_secret';
  if u is null or not exists (select 1 from pg_extension where extname = 'pg_net') then return null; end if;
  select jsonb_agg(id) into ids from nn;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using u, jsonb_build_object('ids', ids), jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', coalesce(sec, ''));
  return null;
exception when others then return null;
end $$;
drop trigger if exists notices_push on notices;
create trigger notices_push after insert on notices referencing new table as nn for each statement execute function notices_push();

-- ===== تقليل الاستهلاك: سؤال صغير «أكو شي جديد؟» بدل تحميل كل القوائم كل 15 ثانية ===== --
-- updated_at يتحدث تلقائياً مع أي إضافة أو تعديل (وما يكدر المحل يغيّره بنفسه)
create or replace function _touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists orders_touch on orders;
create trigger orders_touch before insert or update on orders for each row execute function _touch();
create index if not exists orders_shop_idx on orders(shop_id, id desc);
create index if not exists orders_batch_idx on orders(batch);   -- مراجعة/تعديل الطلب تبحث بالدفعة
create index if not exists orders_upd_idx on orders(updated_at);
create index if not exists orders_shop_upd_idx on orders(shop_id, updated_at desc);
create index if not exists orders_shop_created_idx on orders(shop_id, created_at desc);
create index if not exists orders_pending_idx on orders(created_at desc) where status in ('new','baghdad');
create index if not exists notices_all_idx on notices(id desc) where target = 'all';
create index if not exists notices_staff_idx on notices(id desc) where target in ('admin','all');
create index if not exists notices_created_idx on notices(created_at);
create index if not exists orders_created_idx on orders(created_at desc);
-- عدّاد الحذف (حذف عدسات أو محل): يخلي اللوحة تعيد التحميل الكامل
create table if not exists rev(k text primary key, v bigint not null default 0);
alter table rev enable row level security;
insert into rev values ('orders_del', 0) on conflict (k) do nothing;
create or replace function _bump_del() returns trigger language plpgsql security definer set search_path = public as $$
begin update rev set v = v + 1 where k = 'orders_del'; return null; end $$;
drop trigger if exists orders_del_rev on orders;
create trigger orders_del_rev after delete on orders for each statement execute function _bump_del();

-- بصمة المدير: الطلبات | الحذف | الإشعارات | المحلات
create or replace function admin_ping(p_key text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  return concat_ws('|',
    coalesce((select max(updated_at) from orders)::text, '-'),
    (select v from rev where k = 'orders_del')::text,
    coalesce((select max(id) from notices where target in ('admin','all')), 0) || ':' || (select count(*) from (select 1 from notices where target in ('admin','all') order by id desc limit 100) q),
    (select count(*) || ':' || coalesce(max(created_at)::text, '-') from shops));
end $$;
-- بصمة المحل: طلباته | إشعاراته
-- (الحذف يُكتشف من عدّاد rev العام، فما نحتاج count(*) على كل طلبات المحل)
create or replace function shop_ping() returns text
language sql security definer set search_path = public as $$
  select concat_ws('|',
    coalesce((select max(updated_at)::text from orders where shop_id = auth.uid()), '-') || ':' || (select v from rev where k = 'orders_del'),
    coalesce((select max(id) from notices where target = 'all'), 0) || ':' || coalesce((select max(id) from notices where target = 'shop' and shop_id = auth.uid()), 0));
$$;
revoke all on function admin_ping(text), shop_ping() from public;
grant execute on function admin_ping(text) to anon, authenticated;
grant execute on function shop_ping() to authenticated;

-- ===== تعديل الطلب من المحل =====
-- مسموح فقط للسطور اللي بعدها (new) أي ما راجعتها الإدارة. المحل ما يكدر يحدّث الجدول مباشرة، فقط عبر هذه الدالة.
-- p_lines: [{id, sph, cyl, axis, add_pw, qty}] للتعديل، أو [{id, delete:true}] للحذف. p_set_delivery = غيّر التوصيل (null = بدون)
create or replace function shop_edit_order(p_batch uuid, p_lines jsonb, p_delivery text default null, p_set_delivery boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); l jsonb; o orders; nm text; n_upd int := 0; n_del int := 0; n_left int; n_dlv int := 0;
  v_sph numeric; v_cyl numeric; v_add numeric; v_axis int; v_qty int; v_color text;
begin
  if me is null or not exists (select 1 from shops s where s.id = me) then raise exception 'سجّل دخول أولاً'; end if;
  if exists (select 1 from shops s where s.id = me and s.disabled) then raise exception 'الحساب معطّل'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then raise exception 'بيانات التعديل غير صحيحة'; end if;
  if p_set_delivery and p_delivery is not null and p_delivery not in ('daily','second') then raise exception 'نوع التوصيل غير صحيح'; end if;
  perform 1 from orders where batch = p_batch and shop_id = me for update;      -- قفل: ما تتغير الحالة أثناء التعديل
  if not found then raise exception 'الطلب غير موجود'; end if;
  if not exists (select 1 from orders where batch = p_batch and shop_id = me and status = 'new') then
    raise exception 'تمت مراجعة الطلب من الإدارة، لا يمكن تعديله';
  end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    select * into o from orders where id = (l->>'id')::bigint and batch = p_batch and shop_id = me;
    if not found then raise exception 'سطر غير موجود بهذا الطلب'; end if;
    if o.status <> 'new' then raise exception 'تمت مراجعة إحدى العدسات، لا يمكن تعديلها'; end if;
    if coalesce((l->>'delete')::boolean, false) then
      delete from orders where id = o.id; n_del := n_del + 1; continue;
    end if;
    v_sph := (l->>'sph')::numeric; v_cyl := (l->>'cyl')::numeric; v_add := coalesce((l->>'add_pw')::numeric, 0);
    v_axis := nullif(l->>'axis', '')::int; v_qty := (l->>'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 999 then raise exception 'عدد العدسات من 1 إلى 999'; end if;
    if not _rx_ok(o.type, v_sph, v_cyl, v_add, v_axis) then raise exception 'درجات غير صحيحة لعدسة %', _type_label(o.type); end if;
    v_color := case when l ? 'color' and left(o.type, 3) = 'cl_' then nullif(left(trim(l->>'color'), 40), '') else o.color end;
    if (o.sph, o.cyl, o.axis, o.add_pw, o.qty, o.color) is distinct from (v_sph, v_cyl, v_axis::smallint, v_add, v_qty, v_color) then
      update orders set color = v_color, sph = v_sph, cyl = v_cyl, axis = v_axis, add_pw = v_add, qty = v_qty, edited_at = now() where id = o.id;
      n_upd := n_upd + 1;
    end if;
  end loop;
  select count(*) into n_left from orders where batch = p_batch and shop_id = me;
  if n_left = 0 then raise exception 'لازم يبقى سطر واحد على الأقل بالطلب'; end if;
  if p_set_delivery then
    update orders set delivery = p_delivery, edited_at = now() where batch = p_batch and shop_id = me and delivery is distinct from p_delivery;
    get diagnostics n_dlv = row_count;
  end if;
  if n_upd + n_del + n_dlv = 0 then return; end if;
  select name into nm from shops where id = me;
  insert into notices(target, title, body) values ('admin', 'عدّل ' || nm || ' طلبه',
    concat_ws(' · ', case when n_upd > 0 then n_upd || ' سطر معدّل' end, case when n_del > 0 then n_del || ' سطر محذوف' end,
              case when n_dlv > 0 then 'التوصيل: ' || coalesce(case p_delivery when 'second' then 'بعد العصر' when 'daily' then 'اليوم' end, 'بدون') end));
  perform _notify_reviewed(array[p_batch]);   -- إذا الحذف خلّى الطلب مكتمل المراجعة وفيه بغداد
end $$;
revoke all on function shop_edit_order(uuid, jsonb, text, boolean) from public, anon;
grant execute on function shop_edit_order(uuid, jsonb, text, boolean) to authenticated;

-- تعديل عدسة بحالة «طلب بغداد» من المحل (بدل تثبيت/إلغاء): تتغيّر وترجع «قيد المراجعة» حتى الإدارة تشوف إذا البديل متوفر
create or replace function shop_change_order(p_line jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o orders; n orders; nm text;
begin
  select name into nm from shops where id = me and not disabled;
  if not found then raise exception 'لا يمكن تعديل هذا الطلب'; end if;
  select * into o from orders where id = (p_line->>'id')::bigint and shop_id = me for update;
  if not found then raise exception 'العدسة غير موجودة'; end if;
  if o.status <> 'baghdad' then raise exception 'تغيّرت حالة العدسة، حدّث الصفحة'; end if;
  n := o; n.sph := (p_line->>'sph')::numeric; n.cyl := (p_line->>'cyl')::numeric; n.add_pw := coalesce((p_line->>'add_pw')::numeric, 0);
  n.axis := nullif(p_line->>'axis', '')::int; n.qty := (p_line->>'qty')::int;
  if p_line ? 'color' and left(o.type, 3) = 'cl_' then n.color := nullif(left(trim(p_line->>'color'), 40), ''); end if;
  if n.qty is null or n.qty < 1 or n.qty > 999 then raise exception 'عدد العدسات من 1 إلى 999'; end if;
  if _rx_ok(o.type, n.sph, n.cyl, n.add_pw, n.axis) is not true then raise exception 'درجات غير صحيحة لعدسة %', _type_label(o.type); end if;
  if (o.sph, o.cyl, o.axis, o.add_pw, o.qty, o.color) is not distinct from (n.sph, n.cyl, n.axis, n.add_pw, n.qty, n.color) then return; end if;
  update orders set sph = n.sph, cyl = n.cyl, axis = n.axis, add_pw = n.add_pw, qty = n.qty, color = n.color,
         status = 'new', short_qty = 0, admin_note = null, edited_at = now(), updated_at = now() where id = o.id;
  insert into notices(target, title, body) values ('admin', 'عدّل ' || nm || ' عدسة بغداد',
    'كانت: ' || _rx_text(o.type, o.sph, o.cyl, o.axis, o.add_pw, o.qty) || coalesce(' | ' || o.color, '') || E'\nصارت: ' || _rx_text(n.type, n.sph, n.cyl, n.axis, n.add_pw, n.qty) || coalesce(' | ' || n.color, ''));
end $$;
revoke all on function shop_change_order(jsonb) from public, anon;
grant execute on function shop_change_order(jsonb) to authenticated;

-- ===== الحسابات (للمدير): إجمالي كل محل + ملخص تفصيلي. p_from = بداية الفترة (null = كل السجل) ===== --
-- العدسات الملغاة ما تنحسب ضمن «العدسات»، وتظهر لحالها. الطلب = دفعة (قائمة) المحل
drop function if exists admin_accounts(text, timestamptz);
create function admin_accounts(p_key text, p_from timestamptz default null)
returns table(shop_id uuid, name text, whatsapp text, disabled boolean, orders bigint, lenses bigint, cancelled bigint, second_deliveries bigint, last_order timestamptz, items bigint)
language plpgsql security definer set search_path = public as $$
begin
  perform _chk_admin(p_key);
  return query
    select s.id, s.name, s.whatsapp, s.disabled,
           count(distinct o.batch),
           coalesce(sum(o.qty) filter (where o.status <> 'cancelled' and left(o.type, 3) <> 'ac_'), 0)::bigint,
           coalesce(sum(o.qty) filter (where o.status = 'cancelled'), 0)::bigint,
           count(distinct o.batch) filter (where o.delivery = 'second' and o.status <> 'cancelled'),   -- الطلب الملغي كله ما تنحسب أجرته
           max(o.created_at),
           coalesce(sum(o.qty) filter (where o.status <> 'cancelled' and left(o.type, 3) = 'ac_'), 0)::bigint   -- المستلزمات لحالها
      from shops s left join orders o on o.shop_id = s.id and (p_from is null or o.created_at >= p_from)
     group by s.id order by 5 desc, 6 desc, s.name;
end $$;

drop function if exists admin_shop_summary(text, uuid, timestamptz);
create function admin_shop_summary(p_key text, p_shop uuid, p_from timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform _chk_admin(p_key);
  with o as (select * from orders where shop_id = p_shop and (p_from is null or created_at >= p_from))
  select jsonb_build_object(
    'orders',   (select count(distinct batch) from o),
    'lenses',   coalesce((select sum(qty) from o where status <> 'cancelled' and left(type, 3) <> 'ac_'), 0),
    'items',    coalesce((select sum(qty) from o where status <> 'cancelled' and left(type, 3) = 'ac_'), 0),
    'cancelled', coalesce((select sum(qty) from o where status = 'cancelled'), 0),
    'second',   (select count(distinct batch) from o where delivery = 'second' and status <> 'cancelled'),
    'first_order', (select min(created_at) from o),
    'last_order',  (select max(created_at) from o),
    'by_type',  coalesce((select jsonb_agg(jsonb_build_object('type', type, 'lenses', q) order by q desc, type)
                            from (select type, sum(qty) q from o where status <> 'cancelled' group by type) t), '[]'::jsonb),
    'by_status', coalesce((select jsonb_object_agg(status, q) from (select status, sum(qty) q from o group by status) t), '{}'::jsonb),
    'by_month', coalesce((select jsonb_agg(jsonb_build_object('month', m, 'orders', ord, 'lenses', l) order by m desc)
                            from (select to_char(created_at at time zone 'Asia/Baghdad', 'YYYY-MM') m, count(distinct batch) ord,
                                         coalesce(sum(qty) filter (where status <> 'cancelled' and left(type, 3) <> 'ac_'), 0) l from o group by 1) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function admin_accounts(text, timestamptz), admin_shop_summary(text, uuid, timestamptz) from public;
grant execute on function admin_accounts(text, timestamptz), admin_shop_summary(text, uuid, timestamptz) to anon, authenticated;

-- المحل يدخل بس هذي الأعمدة بالطلبات: ما يكدر يحدد id أو created_at أو edited_at أو الحالة
revoke insert on orders from authenticated;
grant insert (shop_id, batch, type, sph, cyl, axis, add_pw, qty, eye, note, delivery, color) on orders to authenticated;

-- ===== إدارة المشرفين والإعدادات (المدير فقط) =====
create or replace function admin_staff_list(p_key text) returns table(id uuid, name text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin perform _chk_admin(p_key); return query select s.id, s.name, s.created_at from staff s order by s.created_at; end $$;

create or replace function admin_staff_add(p_key text, p_name text, p_new_key text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r record; h text;
begin
  perform _chk_admin(p_key);
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'اكتب اسم المشرف'; end if;
  if p_new_key is null or length(p_new_key) < 10 or length(p_new_key) > 200 then raise exception 'مفتاح المشرف لازم 10 أحرف على الأقل'; end if;
  if (select count(*) from staff) >= 20 then raise exception 'وصلت الحد الأقصى للمشرفين (20)'; end if;
  select value into h from app_config where key = 'admin_key_hash';
  if h is not null and crypt(p_new_key, h) = h then raise exception 'هذا مفتاح المدير، اختر مفتاح ثاني'; end if;
  for r in select key_hash from staff loop
    if crypt(p_new_key, r.key_hash) = r.key_hash then raise exception 'هذا المفتاح مستخدم لمشرف ثاني'; end if;
  end loop;
  insert into staff(name, key_hash) values (trim(p_name), crypt(p_new_key, gen_salt('bf', 10)));
end $$;

create or replace function admin_staff_delete(p_key text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk_admin(p_key);
  delete from admin_sessions where sid = p_id;   -- يطلع المشرف فوراً
  delete from staff where id = p_id;
end $$;

-- تغيير مفتاح المدير (12 حرف على الأقل). كل الجلسات الثانية تنتهي
create or replace function admin_change_key(p_key text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  perform _chk_admin(p_key);
  if p_new is null or length(p_new) < 12 or length(p_new) > 200 then raise exception 'مفتاح المدير لازم 12 حرف على الأقل'; end if;
  for r in select key_hash from staff loop
    if crypt(p_new, r.key_hash) = r.key_hash then raise exception 'هذا المفتاح مستخدم لمشرف، اختر مفتاح ثاني'; end if;
  end loop;
  insert into app_config values ('admin_key_hash', crypt(p_new, gen_salt('bf', 10))) on conflict (key) do update set value = excluded.value;
  delete from admin_sessions where h <> encode(digest(p_key, 'sha256'), 'hex');
  delete from web_push where is_admin;
  delete from push_tokens where is_admin;   -- الأجهزة القديمة ما توصلها إشعارات الإدارة بعد تغيير المفتاح (كل جهاز يتسجل من جديد عند الدخول)
end $$;

-- وضع الموافقة: المحل اللي يسجّل بنفسه ينفتح حسابه معطّلاً لحد ما المدير يفعّله (افتراضياً مطفي)
create or replace function admin_set_approve_new(p_key text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk_admin(p_key);
  insert into app_config values ('approve_new', case when p_on then '1' else '0' end) on conflict (key) do update set value = excluded.value;
end $$;
create or replace function _approve_new() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value from app_config where key = 'approve_new'), '0') = '1' $$;

create or replace function shops_before_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and auth.uid() = new.id then new.disabled := _approve_new(); end if;   -- تسجيل ذاتي فقط (مو إضافة الإدارة)
  return new;
end $$;
drop trigger if exists shops_before_insert on shops;
create trigger shops_before_insert before insert on shops for each row execute function shops_before_insert();
create or replace function shops_after_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and auth.uid() = new.id then
    insert into notices(target, title, body) values ('admin', 'محل جديد: ' || new.name, new.whatsapp || case when new.disabled then ' · بانتظار موافقتك' else '' end);
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists shops_after_insert on shops;
create trigger shops_after_insert after insert on shops for each row execute function shops_after_insert();

-- حدود الإدخال لكل محل: 200 سطر بالإرسال الواحد و400 سطر بالساعة (يمنع الإغراق)
create or replace function orders_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from nt) > 200 then raise exception 'الطلب الواحد أقصى شي 200 سطر'; end if;
  if exists (select 1 from (select distinct shop_id from nt) s
              where (select count(*) from orders o where o.shop_id = s.shop_id and o.created_at > now() - interval '1 hour') > 400) then
    raise exception 'تجاوزت الحد المسموح من الطلبات بالساعة، حاول بعد قليل';
  end if;
  return null;
end $$;
drop trigger if exists orders_limit on orders;
create trigger orders_limit after insert on orders referencing new table as nt for each statement execute function orders_limit();

-- ===== تقليل السطح المكشوف =====
-- الزائر غير المسجّل (anon) ما له أي وصول مباشر للجداول: كل شي عبر الدوال فقط. والجداول الداخلية مغلقة حتى عن المسجّلين
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on staff, admin_sessions, admin_fail, rev, push_tokens, web_push, vapid, app_config from authenticated;
-- دوال المساعدة بدون مسار بحث ثابت (تحذير Supabase Advisor)
alter function _rx_ok(text, numeric, numeric, numeric, int) set search_path = public;
alter function _pw(numeric) set search_path = public;
alter function _type_label(text) set search_path = public;
alter function _rx_text(text, numeric, numeric, int, numeric, int) set search_path = public;
alter function _touch() set search_path = public;
-- دوال الـ triggers ما تنادى من الواجهة
revoke all on function _bump_del(), notices_push(), orders_notice_new(), orders_limit(), shops_before_insert(), shops_after_insert(), _touch(), _approve_new() from public, anon, authenticated;
-- دوال المدير الجديدة
revoke all on function admin_staff_list(text), admin_staff_add(text,text,text), admin_staff_delete(text,uuid), admin_change_key(text,text), admin_set_approve_new(text,boolean) from public;
grant execute on function admin_staff_list(text), admin_staff_add(text,text,text), admin_staff_delete(text,uuid), admin_change_key(text,text), admin_set_approve_new(text,boolean) to anon, authenticated;

-- تحديث كاش واجهة Supabase حتى تظهر الدوال الجديدة فوراً
notify pgrst, 'reload schema';
