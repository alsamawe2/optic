import { Pool } from 'pg';
const g = globalThis;
export const pool = g.__pool || (g.__pool = new Pool({ connectionString: process.env.DATABASE_URL }));
let ready = g.__ready;
export function init() {
  return ready || (g.__ready = ready = pool.query(`
    create table if not exists shops(
      id serial primary key, name text not null,
      whatsapp text not null unique, password_hash text not null,
      created_at timestamptz default now());
    create table if not exists stock(
      shop_id int references shops(id) on delete cascade,
      type text not null, sph numeric(4,2) not null,
      cyl numeric(4,2) not null, add_pw numeric(4,2) not null default 0,
      qty int not null check (qty>0),
      primary key(shop_id,type,sph,cyl,add_pw));
    create table if not exists orders(
      id serial primary key, shop_id int references shops(id) on delete cascade,
      type text not null, sph numeric(4,2) not null, cyl numeric(4,2) not null,
      add_pw numeric(4,2) not null default 0, qty int not null default 1,
      eye text, note text, status text not null default 'new',
      created_at timestamptz default now());`));
}
