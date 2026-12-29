// جلسة الإدارة محفوظة بالجهاز: تبقى بعد إغلاق التطبيق وعند فتحه من الإشعار. تنتهي بالخروج، أو 30 يوم بدون استخدام (من السيرفر)
// المحفوظ توكن مؤقت مو المفتاح. المفتاح الصريح (قاعدة قديمة بدون admin_login) يبقى للجلسة الحالية فقط
import { keep, drop } from './store';
const K = 'ak';
export const getAk = () => { try { return localStorage.getItem(K) || sessionStorage.getItem(K) || ''; } catch { return ''; } };
export const setAk = (v, temp) => { if (!temp) return keep(K, v); try { sessionStorage.setItem(K, v); } catch {} };
export const clearAk = () => { drop(K); try { sessionStorage.removeItem(K); } catch {} };
