export const dynamic = 'force-dynamic';
import bcrypt from 'bcryptjs';
import { pool, init } from '@/lib/db';
import { json, isAdmin } from '@/lib/auth';
import { normPhone } from '@/lib/lenses';
export async function GET(req) {
  await init(); if (!isAdmin(req)) return json({ error: 'مفتاح الأدمن غلط' }, 401);
  return json((await pool.query('select id,name,whatsapp,created_at from shops order by id desc')).rows);
}
export async function POST(req) {
  await init(); if (!isAdmin(req)) return json({ error: 'مفتاح الأدمن غلط' }, 401);
  const { name, whatsapp, password } = await req.json();
  const wa = normPhone(whatsapp);
  if (!name?.trim() || wa.length < 10 || String(password || '').length < 6) return json({ error: 'الاسم + رقم واتساب صحيح + كلمة سر 6 أحرف على الأقل' }, 400);
  try {
    await pool.query('insert into shops(name,whatsapp,password_hash) values($1,$2,$3)', [name.trim(), wa, await bcrypt.hash(password, 10)]);
  } catch (e) { return json({ error: e.code === '23505' ? 'الرقم مسجل مسبقاً' : 'خطأ' }, 409); }
  return json({ ok: true });
}
export async function PATCH(req) { // تغيير كلمة سر محل
  await init(); if (!isAdmin(req)) return json({ error: 'مفتاح الأدمن غلط' }, 401);
  const { id, password } = await req.json();
  if (String(password || '').length < 6) return json({ error: 'كلمة السر قصيرة' }, 400);
  await pool.query('update shops set password_hash=$1 where id=$2', [await bcrypt.hash(password, 10), id]);
  return json({ ok: true });
}
