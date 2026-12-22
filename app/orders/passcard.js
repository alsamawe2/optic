'use client';
import { useState } from 'react';
import { sb, tempClient, arErr } from '@/lib/supabase';
// تغيير كلمة السر من المحل نفسه: يتأكد من الحالية أولاً، وبعد التغيير يطلّع باقي الأجهزة
export default function PassCard({ shop }) {
  const [cur, setCur] = useState(''), [nw, setNw] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); if (busy) return; setErr(''); setOk(false);
    if (nw.length < 6) return setErr('كلمة السر الجديدة 6 أحرف على الأقل');
    if (nw === cur) return setErr('كلمة السر الجديدة نفس الحالية');
    setBusy(true);
    try {
      const { data } = await sb.auth.getUser(), t = tempClient();
      const { error: e1 } = await t.auth.signInWithPassword({ email: data.user?.email || `${shop.whatsapp}@optic.shop`, password: cur });
      if (e1) return setErr(e1.code === 'invalid_credentials' ? 'كلمة السر الحالية غلط' : arErr(e1, 'تعذّر الاتصال، حاول مرة ثانية'));
      const { error: e2 } = await sb.auth.updateUser({ password: nw });
      if (e2) { await t.auth.signOut({ scope: 'local' }).catch(() => {}); return setErr(e2.code === 'weak_password' ? 'كلمة السر ضعيفة، اختر أطول وبيها أرقام وحروف' : arErr(e2, 'تعذّر تغيير كلمة السر، حاول مرة ثانية')); }
      await sb.auth.signOut({ scope: 'others' }).catch(() => {});
      setCur(''); setNw(''); setOk(true);
    } catch (x) { setErr(arErr(x, 'تعذّر الاتصال، حاول مرة ثانية')); } finally { setBusy(false); }
  };
  return (<div className="card"><b>كلمة السر</b>
    <form onSubmit={save} className="staff-add">
      <input type="password" autoComplete="current-password" placeholder="كلمة السر الحالية" value={cur} onChange={(e) => setCur(e.target.value)} />
      <input type="password" autoComplete="new-password" placeholder="كلمة السر الجديدة" value={nw} onChange={(e) => setNw(e.target.value)} />
      <button disabled={busy || !cur || !nw}>تغيير كلمة السر</button></form>
    {err && <p className="err">{err}</p>}{ok && <p className="m" style={{ color: '#15803d', fontWeight: 700 }}>تم تغيير كلمة السر ✓</p>}</div>);
}
