'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from './supabase';
export function useShop() {
  const r = useRouter(); const [shop, setShop] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session) return r.replace('/');
      const { data: s } = await sb.from('shops').select('id,name,whatsapp,disabled').eq('id', data.session.user.id).maybeSingle();
      if (!s || s.disabled) { await sb.auth.signOut(); return r.replace(s?.disabled ? '/?disabled=1' : '/'); }
      setShop(s);
    })();
  }, [r]);
  return shop;
}
