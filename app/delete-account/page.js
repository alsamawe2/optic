'use client';
import { useState } from 'react';
import Link from 'next/link';
import { sb, emailOf, arErr } from '@/lib/supabase';
import { Phone, Lock, Trash } from '../icons';
// صفحة حذف الحساب (رابطها مطلوب بـ Google Play): تشتغل من المتصفح بدون التطبيق
export default function DeleteAccount() {
  const [f, setF] = useState({ whatsapp: '', password: '' }), [e, setE] = useState(''), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const go = async (ev) => {
    ev.preventDefault(); setE('');
    if (!confirm('راح ينحذف حساب المحل وكل طلباته نهائياً. متأكد؟')) return;
    setBusy(true);
    try {
      const { error } = await sb.auth.signInWithPassword({ email: emailOf(f.whatsapp), password: f.password });
      if (error) return setE('الرقم أو كلمة السر غلط');
      const { error: e2 } = await sb.rpc('shop_delete_account');
      await sb.auth.signOut();
      if (e2) return setE(arErr(e2, 'تعذّر حذف الحساب، حاول مرة ثانية'));
      setDone(true);
    } catch (x) { setE(arErr(x, 'تعذّر الاتصال، تأكد من الإنترنت')); } finally { setBusy(false); }
  };
  const set = (k) => (x) => setF({ ...f, [k]: x.target.value });
  return (<main style={{ maxWidth: 460 }}>
    <h1>حذف الحساب</h1>
    {done ? <div className="card"><p>تم حذف الحساب وكل الطلبات المرتبطة بيه نهائياً.</p></div> : <>
      <p className="m">يحذف حساب المحل، اسمه ورقمه، وكل طلباته من قاعدة البيانات نهائياً، وما يمكن استرجاعها. تكدر تحذفه أيضاً من داخل التطبيق: طلباتي ← حذف الحساب.</p>
      <form className="card" onSubmit={go}>
        <label><Phone className="ic" /> رقم واتساب المحل</label><input inputMode="tel" dir="ltr" value={f.whatsapp} onChange={set('whatsapp')} placeholder="07xxxxxxxxx" required />
        <label><Lock className="ic" /> كلمة السر</label><input type="password" value={f.password} onChange={set('password')} required />
        {e && <p className="err">{e}</p>}<br />
        <button className="del" style={{ width: '100%' }} disabled={busy}><Trash /> حذف الحساب نهائياً</button>
      </form></>}
    <p className="foot"><Link href="/">رجوع</Link> <Link href="/privacy/">سياسة الخصوصية</Link></p>
  </main>);
}
