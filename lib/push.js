'use client';
// الإشعارات: Firebase داخل تطبيق أندرويد + إشعار النظام بالمتصفح (والصفحة مفتوحة بالخلفية)
import { Capacitor } from '@capacitor/core';
import { sb, BASE } from './supabase';
const native = () => Capacitor.isNativePlatform();
// يتفعّل فقط إذا التطبيق انبنى مع google-services.json (بدونه Firebase ما يشتغل والتسجيل يوقف التطبيق)
export const pushReady = () => native() && process.env.NEXT_PUBLIC_PUSH === '1';
const TOKEN = 'push-token';

// يسجل الجهاز ويحفظ التوكن بقاعدة البيانات عبر save(token)
export async function registerPush(save) {
  if (!pushReady()) return;
  try {
    const { PushNotifications: P } = await import('@capacitor/push-notifications');
    let perm = await P.checkPermissions();
    if (perm.receive.startsWith('prompt')) perm = await P.requestPermissions();
    if (perm.receive !== 'granted') return;
    await P.createChannel({ id: 'orders', name: 'الطلبات والتبليغات', importance: 5, visibility: 1, vibration: true }).catch(() => {});
    await P.removeAllListeners();
    await P.addListener('registration', (t) => { try { localStorage.setItem(TOKEN, t.value); } catch {} save(t.value); });
    await P.addListener('pushNotificationReceived', (n) => window.dispatchEvent(new CustomEvent('push-received', { detail: n.data || {} })));
    await P.addListener('pushNotificationActionPerformed', (a) => window.dispatchEvent(new CustomEvent('push-open', { detail: a.notification?.data || {} })));
    await P.register();
  } catch {}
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
