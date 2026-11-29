'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb, emailOf, configured } from '@/lib/supabase';
export default function Login() {
  const r = useRouter(); const [f, setF] = useState({ whatsapp: '', password: '' }); const [e, setE] = useState('');
  useEffect(() => { sb.auth.getSession().then(({ data }) => data.session && r.replace('/stock/')); }, [r]);
  const go = async (ev) => {
    ev.preventDefault(); setE('');
    if (!configured) return setE('التطبيق غير مربوط بـ Supabase بعد');
    const { error } = await sb.auth.signInWithPassword({ email: emailOf(f.whatsapp), password: f.password });
    if (error) return setE('الرقم أو كلمة السر غلط');
    r.replace('/stock/');
  };
  return (<main style={{ maxWidth: 420 }}><h1>عدساتي</h1><p className="m">دخول صاحب المحل</p>
    <form className="card" onSubmit={go}>
      <label>رقم واتساب المحل</label><input inputMode="tel" dir="ltr" value={f.whatsapp} onChange={(x) => setF({ ...f, whatsapp: x.target.value })} placeholder="07xxxxxxxxx" />
      <label>كلمة السر</label><input type="password" value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} />
      {e && <p className="err">{e}</p>}<br /><button style={{ width: '100%' }}>دخول</button></form></main>);
}
