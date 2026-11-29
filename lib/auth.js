import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET || 'dev-secret');
export async function setSession(shopId) {
  const t = await new SignJWT({ sid: shopId }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('30d').sign(key());
  cookies().set('s', t, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 2592000, secure: process.env.NODE_ENV === 'production' });
}
export async function shopId() {
  try { return (await jwtVerify(cookies().get('s')?.value || '', key())).payload.sid; } catch { return null; }
}
export const json = (d, status = 200) => Response.json(d, { status });
export const isAdmin = (req) => !!process.env.ADMIN_KEY && req.headers.get('x-admin-key') === process.env.ADMIN_KEY;
