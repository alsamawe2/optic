import { createClient } from '@supabase/supabase-js';
import { normPhone } from './lenses';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';
export const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const sb = createClient(URL_, KEY);
// عميل مؤقت بدون حفظ جلسة (للأدمن عند إنشاء حساب محل)
export const tempClient = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
export const emailOf = (wa) => `${normPhone(wa)}@optic.shop`;
// رسالة الخطأ للمستخدم: العربية (من دوال قاعدة البيانات) تظهر كما هي، والإنجليزية التقنية تُستبدل برسالة واضحة
export const arErr = (e, fallback) => (/[\u0600-\u06FF]/.test(e?.message || '') ? e.message
  : /rate limit|too many/i.test(e?.message || '') ? 'محاولات كثيرة، انتظر دقيقة وحاول مرة ثانية' : fallback);
