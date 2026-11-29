export const dynamic = 'force-dynamic';
import { pool, init } from '@/lib/db';
import { shopId, json } from '@/lib/auth';
import { TYPES, RANGE, valid, fmt } from '@/lib/lenses';
export async function GET() {
  await init();
  const id = await shopId(); if (!id) return json({ error: 'auth' }, 401);
  const { rows } = await pool.query(
    'select id,type,sph::float,cyl::float,add_pw::float "add",qty,eye,note,status,created_at from orders where shop_id=$1 order by id desc limit 200', [id]);
  return json(rows);
}
export async function POST(req) {
  await init();
  const id = await shopId(); if (!id) return json({ error: 'auth' }, 401);
  const { items } = await req.json();            // [{type,sph,cyl,add,qty,eye,note}]
  if (!Array.isArray(items) || !items.length || items.length > 50) return json({ error: 'بيانات غير صحيحة' }, 400);
  for (const o of items) {
    const t = TYPES.find((x) => x.key === o.type);
    if (!t || !valid(o.sph, RANGE.sph) || !valid(o.cyl, RANGE.cyl) || (t.hasAdd ? !valid(o.add, RANGE.add) : (o.add || 0) !== 0)
        || !Number.isInteger(o.qty) || o.qty < 1 || o.qty > 999) return json({ error: 'بيانات غير صحيحة' }, 400);
  }
  for (const o of items)
    await pool.query('insert into orders(shop_id,type,sph,cyl,add_pw,qty,eye,note) values($1,$2,$3,$4,$5,$6,$7,$8)',
      [id, o.type, o.sph, o.cyl, o.add || 0, o.qty, o.eye || null, (o.note || '').slice(0, 200) || null]);
  const { rows } = await pool.query('select name,whatsapp from shops where id=$1', [id]);
  const lines = items.map((o, i) => {
    const t = TYPES.find((x) => x.key === o.type);
    return `${i + 1}) ${t.label} | SPH ${fmt(o.sph)} | CYL ${fmt(o.cyl)}${t.hasAdd ? ` | ADD ${fmt(o.add)}` : ''}${o.eye ? ` | ${o.eye === 'R' ? 'يمين' : 'يسار'}` : ''} | العدد ${o.qty}${o.note ? ` | ${o.note}` : ''}`;
  });
  const text = `طلب عدسات من ${rows[0].name} (${rows[0].whatsapp})\n` + lines.join('\n');
  const to = (process.env.SUPPLIER_WHATSAPP || '').replace(/\D/g, '');
  return json({ ok: true, wa: `https://wa.me/${to}?text=${encodeURIComponent(text)}` });
}
