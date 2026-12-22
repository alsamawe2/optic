'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb, signOut } from './supabase';
// يرجع [المحل، منقطع؟]. انقطاع الإنترنت ما يطلّع المحل من حسابه: نعيد المحاولة لحد ما يرجع الاتصال
export function useShop() {
  const r = useRouter(); const [shop, setShop] = useState(null), [off, setOff] = useState(false);
  useEffect(() => {
    let stop = false, t = 0, n = 0;
    const again = () => { if (stop) return; setOff(true); clearTimeout(t); t = setTimeout(run, Math.min(30000, 3000 * 2 ** n++)); };
    const run = async () => {
      try {
        const { data, error } = await sb.auth.getSession();
        if (stop) return;
        if (!data.session) return error?.name === 'AuthRetryableFetchError' ? again() : r.replace('/');
        const { data: s, error: e } = await sb.from('shops').select('id,name,whatsapp,disabled').eq('id', data.session.user.id).maybeSingle();
        if (stop) return;
        if (e) return again();
        if (!s || s.disabled) { await signOut(); return r.replace(s?.disabled ? '/?disabled=1' : '/'); }
        setOff(false); setShop(s);
      } catch { again(); }
    };
    run();
    return () => { stop = true; clearTimeout(t); };
  }, [r]);
  return [shop, off];
}
