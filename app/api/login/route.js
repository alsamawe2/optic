export const dynamic = 'force-dynamic';
import bcrypt from 'bcryptjs';
import { pool, init } from '@/lib/db';
import { setSession, json } from '@/lib/auth';
import { normPhone } from '@/lib/lenses';
export async function POST(req) {
  await init();
  const { whatsapp, password } = await req.json();
  const { rows } = await pool.query('select * from shops where whatsapp=$1', [normPhone(whatsapp)]);
  const s = rows[0];
  if (!s || !(await bcrypt.compare(String(password || ''), s.password_hash))) return json({ error: 'الرقم أو كلمة السر غلط' }, 401);
  await setSession(s.id);
  return json({ ok: true });
}
