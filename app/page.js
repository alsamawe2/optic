'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
export default function Login() {
  const [f, setF] = useState({ whatsapp: '', password: '' }); const [e, setE] = useState('');
  const go = async (ev) => { ev.preventDefault(); try { await api('/api/login', f); location.href = '/stock'; } catch (x) { setE(x.message); } };
  return (<main style={{ maxWidth: 420 }}><h1>عدساتي</h1><p className="m">دخول صاحب المحل</p>
    <form className="card" onSubmit={go}>
      <label>رقم واتساب المحل</label><input inputMode="tel" dir="ltr" value={f.whatsapp} onChange={(x) => setF({ ...f, whatsapp: x.target.value })} placeholder="07xxxxxxxxx" />
      <label>كلمة السر</label><input type="password" value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} />
      {e && <p className="err">{e}</p>}<br /><button style={{ width: '100%' }}>دخول</button></form></main>);
}
