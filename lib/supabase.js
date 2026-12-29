import { createClient } from '@supabase/supabase-js';
import { normPhone } from './lenses';
import { native, authStorage, drop, AUTH_KEY } from './store';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';
export const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
// مهلة 20 ثانية لكل طلب: السيرفر البطيء ما يخلي الطلبات تتراكم أو الواجهة تعلق
const tfetch = (u, o = {}) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  if (o.signal) o.signal.addEventListener('abort', () => c.abort());
  return fetch(u, { ...o, signal: c.signal })
    // تجديد الجلسة: ضغط أو عطل مؤقت بالسيرفر (429/5xx) = إعادة محاولة، مو تسجيل خروج
    .then(async (r) => {
      if (r.ok || !/grant_type=refresh_token/.test(String(u?.url || u))) return r;
      if (r.status === 429 || r.status >= 500) return new Response('{"message":"retry"}', { status: 503 });
      const j = await r.clone().json().catch(() => ({})); try { sessionStorage.setItem('out', String(j.error_code || j.code || r.status)); } catch {}   // السيرفر رفض الجلسة: السبب يظهر بصفحة الدخول
      return r;
    }).finally(() => clearTimeout(t));
};
export const sb = createClient(URL_, KEY, { global: { fetch: tfetch }, ...(native() && { auth: { storage: authStorage } }) });
// خروج من هذا الجهاز فقط (الافتراضي بـ Supabase يطلّع كل أجهزة المحل)
// وبدون إنترنت المكتبة ما تمسح الجلسة، فنمسحها يدوياً حتى الخروج يصير فعلاً
export const signOut = async () => {
  const { error } = await sb.auth.signOut({ scope: 'local' }).catch((error) => ({ error }));
  if (error) await drop(AUTH_KEY);
};
// عميل مؤقت بدون حفظ جلسة (للأدمن عند إنشاء حساب محل)
export const tempClient = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: tfetch } });
export const emailOf = (wa) => `${normPhone(wa)}@optic.shop`;
// رسالة الخطأ للمستخدم: العربية (من دوال قاعدة البيانات) تظهر كما هي، والإنجليزية التقنية تُستبدل برسالة واضحة
export const arErr = (e, fallback) => (/[\u0600-\u06FF]/.test(e?.message || '') ? e.message
  : /rate limit|too many/i.test(e?.message || '') ? 'محاولات كثيرة، انتظر دقيقة وحاول مرة ثانية' : fallback);
