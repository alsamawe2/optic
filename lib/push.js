'use client';
// الإشعارات: Firebase داخل تطبيق أندرويد + إشعار النظام بالمتصفح (والصفحة مفتوحة بالخلفية)
import { Capacitor } from '@capacitor/core';
import { sb, BASE } from './supabase';
import { TONES, getTone } from './beep';
const native = () => Capacitor.isNativePlatform();
// يتفعّل فقط إذا التطبيق انبنى مع google-services.json (بدونه Firebase ما يشتغل والتسجيل يوقف التطبيق)
export const pushReady = () => native() && process.env.NEXT_PUBLIC_PUSH === '1';
const TOKEN = 'push-token';

// حالة تسجيل الجهاز (تظهر بقائمة الإشعارات حتى نعرف ليش ما وصل إشعار): web | nobuild | wait | ok | denied | error | timeout | savefail
let status = { s: 'idle', msg: '' };
const setStatus = (s, msg = '') => { status = { s, msg: String(msg || '').slice(0, 160) }; try { window.dispatchEvent(new CustomEvent('push-status')); } catch {} };
export const appInfo = () => ({ native: native(), version: process.env.NEXT_PUBLIC_APP_VERSION || 'web', firebase: process.env.NEXT_PUBLIC_PUSH === '1' });
export const pushStatus = () => (status.s === 'idle' ? { s: !native() ? 'web' : process.env.NEXT_PUBLIC_PUSH === '1' ? 'idle' : 'nobuild', msg: '' } : status);

// يسجل الجهاز ويحفظ التوكن بقاعدة البيانات عبر save(token) (ترجع نتيجة rpc)
export async function registerPush(save) {
  if (!native()) return setStatus('web');
  if (process.env.NEXT_PUBLIC_PUSH !== '1') return setStatus('nobuild');
  setStatus('wait');
  try {
    const { PushNotifications: P } = await import('@capacitor/push-notifications');
    let perm = await P.checkPermissions();
    if (perm.receive.startsWith('prompt')) perm = await P.requestPermissions();
    if (perm.receive !== 'granted') return setStatus('denied');
    await P.createChannel({ id: 'orders', name: 'الطلبات والتبليغات', importance: 5, visibility: 1, vibration: true }).catch(() => {});
    // قناة لكل نغمة (أندرويد يثبّت صوت القناة عند إنشائها): السيرفر يرسل للقناة حسب النغمة المختارة بالجهاز
    for (let n = 1; n <= TONES.length; n++) await P.createChannel({ id: `orders_t${n}`, name: `الطلبات والتبليغات · ${TONES[n - 1]}`, importance: 5, visibility: 1, vibration: true, sound: `tone${n}.wav` }).catch(() => {});
    await P.removeAllListeners();
    await P.addListener('registration', async (t) => {
      try { localStorage.setItem(TOKEN, t.value); } catch {}
      try { const r = await save(t.value); setStatus(r?.error ? 'savefail' : 'ok', r?.error?.message); } catch (e) { setStatus('savefail', e?.message); }
    });
    await P.addListener('registrationError', (e) => setStatus('error', e?.error || e?.message));
    await P.addListener('pushNotificationReceived', (n) => window.dispatchEvent(new CustomEvent('push-received', { detail: n.data || {} })));
    await P.addListener('pushNotificationActionPerformed', (a) => window.dispatchEvent(new CustomEvent('push-open', { detail: a.notification?.data || {} })));
    await P.register();
    setTimeout(() => { if (status.s === 'wait') setStatus('timeout'); }, 20000);   // Firebase ما رجّع توكن
  } catch (e) { setStatus('error', e?.message || e); }
}
// حفظ توكن الجهاز مع النغمة المختارة. إذا SQL قديم (بدون p_tone) يحفظ بدونها
const withTone = async (fn, args) => { const r = await sb.rpc(fn, { ...args, p_tone: getTone() }); return r.error?.code === 'PGRST202' ? sb.rpc(fn, args) : r; };
export const savePushShop = (tk) => withTone('save_push_token', { p_token: tk, p_platform: 'android' });
export const savePushAdmin = (k) => (tk) => withTone('admin_save_push_token', { p_key: k, p_token: tk, p_platform: 'android' });
// غيّر النغمة: حدّث نغمة هذا الجهاز عند السيرفر (التوكن محفوظ محلياً من التسجيل)
export async function updatePushTone(save) {
  let t = null; try { t = localStorage.getItem(TOKEN); } catch {}
  if (t && native()) await save(t).then(() => {}, () => {});
}
// عند الخروج: الجهاز ما يوصله إشعارات الحساب بعد
export async function unregisterPush() {
  let t = null; try { t = localStorage.getItem(TOKEN); } catch {}
  if (t) await sb.rpc('drop_push_token', { p_token: t }).then(() => {}, () => {});
}
// إشعار النظام بالمتصفح لما الصفحة مو ظاهرة (داخل التطبيق Firebase يتكفل)
export function sysNotify(title, body) {
  if (native() || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  try { new Notification(title, { body, icon: `${BASE}/icons/icon-192.png`, lang: 'ar', dir: 'rtl' }); } catch {}
}
export const askWebNotify = () => { if (!native() && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); };

// تشغيل/إلغاء الإشعارات (الصوت + إشعار الموبايل) محفوظ بالجهاز
export const alertsOn = () => { try { return localStorage.getItem('snd') !== '0'; } catch { return true; } };
export const setAlerts = (v) => { try { localStorage.setItem('snd', v ? '1' : '0'); } catch {} };

// غير المقروء: آخر إشعار شافه المستخدم محفوظ بالجهاز
export const seenKey = (who) => `nseen-${who}`;
export const getSeen = (who) => { try { return +localStorage.getItem(seenKey(who)) || 0; } catch { return 0; } };
export const setSeen = (who, id) => { try { localStorage.setItem(seenKey(who), String(id)); } catch {} };
