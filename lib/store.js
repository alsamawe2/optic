'use client';
// حفظ جلسة الدخول داخل تطبيق أندرويد بتخزين النظام (SharedPreferences) إضافة لـ localStorage.
// السبب: WebView يكتب localStorage على القرص بعد ثواني، وإذا أندرويد سدّ التطبيق قبلها تضيع الجلسة أو يرجع توكن قديم = تسجيل خروج.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
export const AUTH_KEY = `sb-${new URL(URL_).hostname.split('.')[0]}-auth-token`;
export const native = () => typeof window !== 'undefined' && Capacitor.isNativePlatform();
const KEYS = ['ak', AUTH_KEY], MARK = 'kv-v1';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
const pget = async (k) => (await Preferences.get({ key: k })).value;
// عند فتح التطبيق: نسخة النظام هي الصحيحة. أول مرة بعد التحديث ننقل الجلسة الحالية إلها
const hydrate = async () => {
  if (await pget(MARK)) { for (const k of KEYS) { const v = await pget(k); v == null ? ls.del(k) : ls.set(k, v); } return; }
  for (const k of KEYS) { const v = ls.get(k); if (v != null) await Preferences.set({ key: k, value: v }); }
  await Preferences.set({ key: MARK, value: '1' });
};
let boot = null, q = Promise.resolve();
export const ready = () => (boot ||= native() ? Promise.race([hydrate().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve());
const later = (f) => (q = q.then(ready).then(f).catch(() => {}));   // بالترتيب، وبعد النقل
export const keep = (k, v) => { ls.set(k, v); return native() ? later(() => Preferences.set({ key: k, value: v })) : q; };
export const drop = (k) => { ls.del(k); return native() ? later(() => Preferences.remove({ key: k })) : q; };
// مخزن Supabase داخل التطبيق
export const authStorage = {
  getItem: async (k) => { await ready(); return ls.get(k); },
  setItem: async (k, v) => { await ready(); if (k === AUTH_KEY) await keep(k, v); else ls.set(k, v); },
  removeItem: async (k) => { await ready(); if (k === AUTH_KEY) await drop(k); else ls.del(k); },
};
export const hasSession = () => { try { return !!JSON.parse(ls.get(AUTH_KEY) || 'null')?.refresh_token; } catch { return false; } };
