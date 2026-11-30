-- شغّله مرة وحدة: Supabase → SQL Editor → New query → الصق → Run
create table if not exists app_config(key text primary key, value text not null);
alter table app_config enable row level security;          -- بدون policies = ممنوع من المتصفح
insert into app_config values('admin_key','CHANGE_ME') on conflict do nothing;
-- بعدها غيّر مفتاح الأدمن:  update app_config set value='مفتاحك-السري' where key='admin_key';

create table if not exists shops(
  id uuid primary key references auth.users on delete cascade,
  name text not null, whatsapp text not null unique, created_at timestamptz default now());

create table if not exists stock(
  shop_id uuid references shops on delete cascade,
  type text not null check (type in ('photo_glass','multi','photo_multi','blocks_blue','blocks_green','photo_blocks_blue','photo_blocks_green','bifocal','white_plastic')),
  sph numeric(4,2) not null check (sph between -10 and 6 and mod(sph*100,25)=0),
  cyl numeric(4,2) not null check (cyl between -4 and 0 and mod(cyl*100,25)=0),
  add_pw numeric(4,2) not null default 0 check ((add_pw=0 and type<>'bifocal') or (type='bifocal' and add_pw between 1 and 3.5 and mod(add_pw*100,25)=0)),
  qty int not null check (qty between 1 and 9999),
  primary key(shop_id,type,sph,cyl,add_pw));

create table if not exists orders(
  id bigserial primary key, shop_id uuid not null references shops on delete cascade,
  type text not null, sph numeric(4,2) not null, cyl numeric(4,2) not null,
  add_pw numeric(4,2) not null default 0, qty int not null check (qty between 1 and 999),
  eye text check (eye in ('R','L')), note text check (length(note)<=200),
  status text not null default 'new', created_at timestamptz default now());

alter table shops enable row level security; alter table stock enable row level security; alter table orders enable row level security;
drop policy if exists "own shop" on shops;
create policy "own shop" on shops for select to authenticated using (id = auth.uid());
drop policy if exists "own stock" on stock;
create policy "own stock" on stock for all to authenticated using (shop_id = auth.uid()) with check (shop_id = auth.uid());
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

create or replace function admin_list_shops(p_key text) returns table(id uuid, name text, whatsapp text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); return query select s.id,s.name,s.whatsapp,s.created_at from shops s order by s.created_at desc; end $$;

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
grant execute on function admin_list_shops(text), admin_add_shop(text,uuid,text,text), admin_reset_password(text,text,text) to anon, authenticated;

-- تسجيل ذاتي: صاحب المحل ينشئ محله بنفسه (الرقم لازم يطابق إيميل حسابه)
drop policy if exists "self register" on shops;
create policy "self register" on shops for insert to authenticated
  with check (id = auth.uid() and (auth.jwt() ->> 'email') = whatsapp || '@optic.shop' and length(name) between 1 and 100);

-- حذف وتعديل محل (أدمن)
create or replace function admin_delete_shop(p_key text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform _chk(p_key); delete from auth.users where id = p_id; end $$;   -- يحذف المحل ومخزونه وطلباته تلقائياً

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
grant select, insert, update, delete on stock to authenticated;
grant select, insert on orders to authenticated;
grant usage, select on sequence orders_id_seq to authenticated;
