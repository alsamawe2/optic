-- شغّله مرة وحدة: Supabase → SQL Editor → New query → الصق → Run
create table if not exists app_config(key text primary key, value text not null);
alter table app_config enable row level security;          -- بدون policies = ممنوع من المتصفح
insert into app_config values('admin_key','CHANGE_ME') on conflict do nothing;
-- بعدها غيّر مفتاح الأدمن:  update app_config set value='مفتاحك-السري' where key='admin_key';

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

-- دوال الأدمن (تتحقق من المفتاح داخل قاعدة البيانات)
create or replace function _chk(p_key text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or p_key = 'CHANGE_ME' or p_key <> (select value from app_config where key='admin_key') then
    raise exception 'مفتاح الأدمن غلط'; end if;
end $$;
revoke all on function _chk(text) from public, anon, authenticated;

create or replace function admin_add_shop(p_key text, p_id uuid, p_name text, p_whatsapp text) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); insert into shops(id,name,whatsapp) values(p_id,p_name,p_whatsapp); end $$;

create or replace function admin_reset_password(p_key text, p_whatsapp text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _chk(p_key);
  if length(p_password) < 6 then raise exception 'كلمة السر قصيرة'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')) where email = p_whatsapp || '@optic.shop';
end $$;
grant execute on function admin_add_shop(text,uuid,text,text), admin_reset_password(text,text,text) to anon, authenticated;

-- تسجيل ذاتي: صاحب المحل ينشئ محله بنفسه (الرقم لازم يطابق إيميل حسابه)
drop policy if exists "self register" on shops;
create policy "self register" on shops for insert to authenticated
  with check (id = auth.uid() and (auth.jwt() ->> 'email') = whatsapp || '@optic.shop' and length(name) between 1 and 100);

-- حذف وتعديل محل (أدمن)
create or replace function admin_delete_shop(p_key text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); delete from auth.users where id = p_id; end $$;   -- يحذف المحل وطلباته تلقائياً

create or replace function admin_update_shop(p_key text, p_id uuid, p_name text, p_whatsapp text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  if length(trim(p_name)) = 0 or length(p_whatsapp) < 10 then raise exception 'بيانات غير صحيحة'; end if;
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
grant select, insert on shops to authenticated;
grant select, insert on orders to authenticated;
grant usage, select on sequence orders_id_seq to authenticated;

-- ===== مراجعة الطلبات: متوفر / غير متوفر (طلب بغداد) / تثبيت ===== --
alter table orders add column if not exists batch uuid not null default gen_random_uuid();
alter table orders add column if not exists updated_at timestamptz default now();
alter table orders drop constraint if exists orders_status_chk;
alter table orders add constraint orders_status_chk check (status in ('new','available','baghdad','confirmed','cancelled'));

create or replace function admin_set_order_status(p_key text, p_ids bigint[], p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  if p_status not in ('available','baghdad') then raise exception 'حالة غير صحيحة'; end if;
  update orders set status = p_status, updated_at = now() where id = any(p_ids) and status in ('new','available','baghdad');
end $$;
grant execute on function admin_set_order_status(text,bigint[],text) to anon, authenticated;

-- ===== لوحة الإدارة: تعطيل محل، إلغاء/حذف طلب، تفاصيل أكثر ===== --
alter table shops add column if not exists disabled boolean not null default false;
alter table orders add column if not exists admin_note text;

-- فحص الدرجات والنوع عند الإدخال فقط (نفس lib/lenses.js). ما يأثر على الطلبات القديمة أو تعديلات الأدمن
create or replace function _rx_ok(p_type text, p_sph numeric, p_cyl numeric, p_add numeric) returns boolean
language sql immutable as $$
  select p_type in ('photo_glass','multi','photo_multi','blocks_blue','blocks_green','photo_blocks_blue','photo_blocks_green','bifocal','white_plastic')
     and p_sph between -10 and 6 and mod(p_sph * 4, 1) = 0
     and p_cyl between -4 and 0 and mod(p_cyl * 4, 1) = 0
     and case when p_type = 'bifocal' then p_add between 1 and 3.5 and mod(p_add * 4, 1) = 0 else p_add = 0 end
$$;

-- المحل المعطّل ما يقدر يرسل طلب، والطلب لازم يكون بدرجات صحيحة
drop policy if exists "own orders add" on orders;
create policy "own orders add" on orders for insert to authenticated
  with check (shop_id = auth.uid() and status = 'new' and admin_note is null and _rx_ok(type, sph, cyl, add_pw)
              and not exists (select 1 from shops s where s.id = auth.uid() and s.disabled));

drop function if exists admin_list_shops(text);
create function admin_list_shops(p_key text)
returns table(id uuid, name text, whatsapp text, created_at timestamptz, disabled boolean)
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); return query select s.id,s.name,s.whatsapp,s.created_at,s.disabled from shops s order by s.created_at desc; end $$;

drop function if exists admin_list_orders(text);
create function admin_list_orders(p_key text)
returns table(id bigint, batch uuid, shop_id uuid, shop_name text, shop_whatsapp text, type text, sph numeric, cyl numeric,
              add_pw numeric, qty int, eye text, note text, status text, admin_note text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  return query select o.id,o.batch,o.shop_id,s.name,s.whatsapp,o.type,o.sph,o.cyl,o.add_pw,o.qty,o.eye,o.note,o.status,o.admin_note,o.created_at
    from orders o join shops s on s.id = o.shop_id order by o.created_at desc, o.id limit 1000;
end $$;

create or replace function admin_set_shop_disabled(p_key text, p_id uuid, p_disabled boolean) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); update shops set disabled = p_disabled where id = p_id; end $$;

create or replace function admin_cancel_orders(p_key text, p_ids bigint[], p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _chk(p_key);
  update orders set status = 'cancelled', admin_note = nullif(left(trim(coalesce(p_note,'')), 200), ''), updated_at = now()
   where id = any(p_ids) and status in ('new','available','baghdad','confirmed');
end $$;

create or replace function admin_delete_orders(p_key text, p_ids bigint[]) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); delete from orders where id = any(p_ids); end $$;

create or replace function shop_answer_order(p_id bigint, p_confirm boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = case when p_confirm then 'confirmed' else 'cancelled' end, updated_at = now()
   where id = p_id and shop_id = auth.uid() and status = 'baghdad'
     and not exists (select 1 from shops s where s.id = auth.uid() and s.disabled);
  if not found then raise exception 'لا يمكن تعديل هذا الطلب'; end if;
end $$;

grant execute on function admin_list_shops(text), admin_list_orders(text), admin_set_shop_disabled(text,uuid,boolean),
  admin_cancel_orders(text,bigint[],text), admin_delete_orders(text,bigint[]) to anon, authenticated;
grant execute on function shop_answer_order(bigint,boolean) to authenticated;

-- ملاحظة الطلب الكامل + ملاحظة السطر تنحفظ بنفس الخانة، فالحد 400 بدل 200
alter table orders drop constraint if exists orders_note_check;
alter table orders add constraint orders_note_check check (length(note) <= 400);

-- جدول المخزون القديم (أُلغي من التطبيق)
drop table if exists stock;

-- حذف الحساب من صاحب المحل نفسه (شرط Google Play): يحذف المستخدم ومحله وطلباته
create or replace function shop_delete_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'سجّل دخول أولاً'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function shop_delete_account() from public, anon;
grant execute on function shop_delete_account() to authenticated;

-- تحديث كاش واجهة Supabase حتى تظهر الدوال الجديدة فوراً
notify pgrst, 'reload schema';
