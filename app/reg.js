'use client';
import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { BASE } from '@/lib/supabase';
import { runBack } from '@/lib/back';
export default function Reg() {
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {   // داخل تطبيق أندرويد: الملفات محلية فما نحتاج Service Worker
      document.documentElement.classList.add('native');
      let h;
      import('@capacitor/app').then(({ App }) => App.addListener('backButton', () => { if (!runBack()) App.minimizeApp(); }).then((x) => { h = x; }));
      return () => h?.remove();
    }
    if (!('serviceWorker' in navigator)) return;
    const m = (e) => { if (e.data?.type === 'push-open' || e.data?.type === 'push-received') window.dispatchEvent(new CustomEvent(e.data.type, { detail: e.data })); };
    navigator.serviceWorker.addEventListener('message', m);   // إشعار وصل / انضغط والموقع مفتوح
    navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    return () => navigator.serviceWorker.removeEventListener('message', m);
  }, []);
  return null;
}
