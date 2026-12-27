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
export const pushStatus = () => (status.s === 'idle' ? { s: !native() ? webState() : process.env.NEXT_PUBLIC_PUSH === '1' ? 'idle' : 'nobuild', msg: '' } : status);

// ===== الويب: آيفون (من الشاشة الرئيسية، iOS 16.4+) والمتصفحات =====
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const webState = () => {
  if (typeof window === 'undefined') return 'web';
  const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (isIOS() && !app) return 'iosadd';
  if (!('PushManager' in window) || !('serviceWorker' in navigator) || typeof Notification === 'undefined') return isIOS() ? 'iosold' : 'web';
  return Notification.permission === 'granted' ? 'idle' : Notification.permission === 'denied' ? 'webdenied' : 'webask';
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (buf, key) => { if (!buf) return false; const a = new Uint8Array(buf); return a.length === key.length && a.every((x, i) => x === key[i]); };
let webTurn = 0;
async function registerWeb(save, ask) {
  const my = ++webTurn, set = (s, m) => { if (my === webTurn) setStatus(s, m); };
  let s = webState();
  if (s === 'webask' && ask) { try { await Notification.requestPermission(); } catch {} s = webState(); }
  if (s !== 'idle') return set(s);
  set('wait');
  try {
    let key = null;
    for (let i = 0; i < 4 && !key; i++) {   // أول مرة: السيرفر يولّد المفتاح ويحتاج ثواني
      if (i) await wait(3000);
      const { data, error } = await sb.rpc('web_push_key');
      if (error) return set(error.code === 'PGRST202' ? 'websql' : 'savefail', error.code === 'PGRST202' ? '' : error.message);
      key = data;
    }
    if (!key) return set('webfn');
    const reg = await Promise.race([navigator.serviceWorker.ready, wait(10000)]);
    if (!reg) return set('error', 'Service Worker');
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (sub && !same(sub.options?.applicationServerKey, raw)) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    if (my !== webTurn) return;   // انلغت الإشعارات أو تغيّر الحساب أثناء التسجيل
    const { keys } = sub.toJSON(), un = (x) => x.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const { error } = await save({ p_endpoint: sub.endpoint, p_p256dh: un(keys.p256dh), p_auth: un(keys.auth) });
    set(error ? 'savefail' : 'ok', error?.message);
  } catch (e) { set('error', e?.message || e); }
}

// يسجل الجهاز ويحفظ التوكن بقاعدة البيانات عبر save(token) (ترجع نتيجة rpc)
export async function registerPush(save, ask) {   // ask = بضغطة من المستخدم (المتصفح ما يسمح بطلب الإذن بدونها)
  if (!native()) return registerWeb(save, ask);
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
export const savePushShop = (tk) => typeof tk === 'object' ? sb.rpc('save_web_push', tk) : withTone('save_push_token', { p_token: tk, p_platform: 'android' });
export const savePushAdmin = (k) => (tk) => typeof tk === 'object' ? sb.rpc('admin_save_web_push', { p_key: k, ...tk }) : withTone('admin_save_push_token', { p_key: k, p_token: tk, p_platform: 'android' });
// غيّر النغمة: حدّث نغمة هذا الجهاز عند السيرفر (التوكن محفوظ محلياً من التسجيل)
export async function updatePushTone(save) {
  let t = null; try { t = localStorage.getItem(TOKEN); } catch {}
  if (t && native()) await save(t).then(() => {}, () => {});
}
// عند الخروج: الجهاز ما يوصله إشعارات الحساب بعد
export async function unregisterPush() {
  if (!native()) {
    webTurn++;   // ما نلغي اشتراك المتصفح نفسه (آيفون ممكن يطلب الإذن من جديد)، نشيله من السيرفر فقط
    try { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (s) await sb.rpc('drop_web_push', { p_endpoint: s.endpoint }); } catch {}
    return setStatus('idle');
  }
  let t = null; try { t = localStorage.getItem(TOKEN); } catch {}
  if (t) await sb.rpc('drop_push_token', { p_token: t }).then(() => {}, () => {});
}
// إشعار النظام بالمتصفح لما الصفحة مو ظاهرة (داخل التطبيق Firebase يتكفل)
export function sysNotify(title, body) {
  if (native() || status.s === 'ok' || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  try { new Notification(title, { body, icon: `${BASE}/icons/icon-192.png`, lang: 'ar', dir: 'rtl' }); } catch {}
}
export const askWebNotify = (save) => { if (!native() && alertsOn() && webState() === 'webask') registerPush(save, true); };

// تشغيل/إلغاء الإشعارات (الصوت + إشعار الموبايل) محفوظ بالجهاز
export const alertsOn = () => { try { return localStorage.getItem('snd') !== '0'; } catch { return true; } };
export const setAlerts = (v) => { try { localStorage.setItem('snd', v ? '1' : '0'); } catch {} };

// غير المقروء: آخر إشعار شافه المستخدم محفوظ بالجهاز
export const seenKey = (who) => `nseen-${who}`;
export const getSeen = (who) => { try { return +localStorage.getItem(seenKey(who)) || 0; } catch { return 0; } };
export const setSeen = (who, id) => { try { localStorage.setItem(seenKey(who), String(id)); } catch {} };
