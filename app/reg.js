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
    if ('serviceWorker' in navigator) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
  }, []);
  return null;
}
