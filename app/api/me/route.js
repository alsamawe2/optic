export const dynamic = 'force-dynamic';
import { pool, init } from '@/lib/db';
import { shopId, json } from '@/lib/auth';
export async function GET() {
  await init();
  const id = await shopId(); if (!id) return json({ error: 'auth' }, 401);
  const { rows } = await pool.query('select id,name,whatsapp from shops where id=$1', [id]);
  return rows[0] ? json(rows[0]) : json({ error: 'auth' }, 401);
}
