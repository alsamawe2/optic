export const dynamic = 'force-dynamic';
import { pool, init } from '@/lib/db';
import { shopId, json } from '@/lib/auth';
import { TYPES, RANGE, valid } from '@/lib/lenses';
export async function GET(req) {
  await init();
  const id = await shopId(); if (!id) return json({ error: 'auth' }, 401);
  const type = new URL(req.url).searchParams.get('type');
  const { rows } = await pool.query(
    'select sph::float,cyl::float,add_pw::float "add",qty from stock where shop_id=$1 and type=$2', [id, type]);
  return json(rows);
}
export async function POST(req) {
  await init();
  const id = await shopId(); if (!id) return json({ error: 'auth' }, 401);
  const { type, sph, cyl, add = 0, qty } = await req.json();
  const t = TYPES.find((x) => x.key === type);
  if (!t || !valid(sph, RANGE.sph) || !valid(cyl, RANGE.cyl) || (t.hasAdd ? !valid(add, RANGE.add) : add !== 0)
      || !Number.isInteger(qty) || qty < 0 || qty > 9999) return json({ error: 'بيانات غير صحيحة' }, 400);
  if (qty === 0) await pool.query('delete from stock where shop_id=$1 and type=$2 and sph=$3 and cyl=$4 and add_pw=$5', [id, type, sph, cyl, add]);
  else await pool.query(
    `insert into stock(shop_id,type,sph,cyl,add_pw,qty) values($1,$2,$3,$4,$5,$6)
     on conflict(shop_id,type,sph,cyl,add_pw) do update set qty=$6`, [id, type, sph, cyl, add, qty]);
  return json({ ok: true });
}
