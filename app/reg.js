'use client';
import { useEffect } from 'react';
import { BASE } from '@/lib/supabase';
export default function Reg() {
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {}); }, []);
  return null;
}
