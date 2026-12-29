'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Credit from './credit';
import { useRouter } from 'next/navigation';
import { sb, signOut, emailOf, configured, arErr, BASE } from '@/lib/supabase';
import { getAk, setAk } from '@/lib/adminKey';
import { ready, hasSession } from '@/lib/store';
import { normPhone } from '@/lib/lenses';
import { Store, Phone, Lock } from './icons';
export default function Login() {
  const r = useRouter(); const [mode, setMode] = useState('in'); const [busy, setBusy] = useState(false), [boot, setBoot] = useState(true);   // boot = نتأكد من الجلسة قبل ما نعرض نموذج الدخول
  const [f, setF] = useState({ name: '', whatsapp: '', password: '' }); const [e, setE] = useState('');
  useEffect(() => {
    // داخل تطبيق أندرويد: إعادة تحميل صفحة مثل /orders/ ترجع ملف الصفحة الرئيسية، فنفتح ملف الصفحة الصحيح
    const p = location.pathname;
    if (p !== `${BASE}/` && p !== BASE && !p.endsWith('.html')) return location.replace(p.replace(/\/?$/, '/') + 'index.html' + location.search);
    const q = new URLSearchParams(location.search);
    if (q.get('out')) setE(`انتهت الجلسة، سجّل دخول مرة ثانية (${q.get('out').slice(0, 40)})`);
    if (q.get('disabled')) setE('هذا الحساب معطّل. تواصل مع الإدارة');
    const showForm = () => { try { const o = sessionStorage.getItem('out'); sessionStorage.removeItem('out'); if (o) setE(`انتهت الجلسة، سجّل دخول مرة ثانية (${o.slice(0, 40)})`); } catch {} setBoot(false); };
    // داخل من قبل (فتح التطبيق أو الضغط على إشعار): ندخله فوراً حتى لو النت بعده ما جاهز، والصفحة الثانية تعيد المحاولة وحدها
    ready().then(() => (getAk() ? r.replace('/admin/') : hasSession() ? r.replace('/orders/') : showForm()));
  }, [r]);
  const hasShop = async () => { const { data, error } = await sb.from('shops').select('id,disabled').maybeSingle(); return { ok: !error && !!data, disabled: !!data?.disabled, error }; };
  const signIn = async () => {
    let { error } = await sb.auth.signInWithPassword({ email: emailOf(f.whatsapp), password: f.password });
    const raw = f.whatsapp.replace(/\D/g, '').replace(/^00/, '');   // حسابات قديمة انحفظ رقمها مثل ما انكتب (770... أو 9640770...)
    if (error?.code === 'invalid_credentials' && /^(7|9640)/.test(raw)) ({ error } = await sb.auth.signInWithPassword({ email: `${raw}@optic.shop`, password: f.password }));
    if (error && (error.name === 'AuthRetryableFetchError' || error.status === 429)) return arErr(error, 'تعذّر الاتصال، تأكد من الإنترنت');   // مو غلط بكلمة السر
    if (error) return /confirm/i.test(error.message) ? 'الحساب غير مؤكد: أوقف Confirm email بـ Supabase' : 'الرقم أو كلمة السر غلط';
    const s = await hasShop();
    if (s.error) { await signOut(); return arErr(s.error, 'تعذّر الاتصال بقاعدة البيانات، حاول مرة ثانية'); }
    if (s.disabled) { await signOut(); return 'هذا الحساب معطّل. تواصل مع الإدارة'; }
    if (!s.ok) { await signOut(); return 'الحساب بدون محل. اضغط "حساب جديد" وأكمل التسجيل'; }
    r.replace('/orders/');
  };
  const signUp = async () => {
    const wa = normPhone(f.whatsapp);
    if (!f.name.trim() || wa.length < 10 || f.password.length < 6) return 'اكتب الاسم + رقم واتساب صحيح + كلمة سر 6 أحرف على الأقل';
    const email = emailOf(wa);
    let { data, error } = await sb.auth.signUp({ email, password: f.password });
    const exists = (error && /already/i.test(error.message)) || (!error && data.user?.identities?.length === 0);
    if (exists) { // الحساب موجود: إذا كلمة السر صحيحة وما عنده محل نكمل التسجيل
      const l = await sb.auth.signInWithPassword({ email, password: f.password });
      if (l.error) return 'الرقم مسجل مسبقاً. اضغط "دخول"';
      data = l.data;
      if ((await hasShop()).ok) return r.replace('/orders/');
    } else if (error) return arErr(error, 'تعذّر إنشاء الحساب، تأكد من الإنترنت وحاول مرة ثانية');
    else if (!data.session) return 'Confirm email مفعّل بـ Supabase، أوقفه من Authentication → Sign In / Providers → Email';
    const { error: e2 } = await sb.from('shops').insert({ id: data.user.id, name: f.name.trim(), whatsapp: wa });
    if (e2) { await signOut(); return e2.code === '23505' ? 'الرقم مسجل مسبقاً' : arErr(e2, 'تعذّر حفظ بيانات المحل، حاول مرة ثانية'); }
    if ((await hasShop()).disabled) { await signOut(); return 'تم تسجيل محلك ✓ وينتظر موافقة الإدارة قبل ما تكدر ترسل طلبات.'; }   // وضع الموافقة مفعّل
    r.replace('/orders/');
  };
  const go = async (ev) => {
    ev.preventDefault(); setE('');
    if (!configured) return setE('التطبيق غير مربوط بـ Supabase بعد');
    if (mode === 'admin') {
      setBusy(true);
      let { data, error } = await sb.rpc('admin_login', { p_key: f.password });   // يرجع توكن مؤقت + الرتبة (مدير أو مشرف)
      if (error?.code === 'PGRST202') {   // قاعدة بيانات قديمة (قبل الترقية): المفتاح مباشرة
        const o = await sb.rpc('admin_list_shops', { p_key: f.password });
        setBusy(false);
        if (o.error) return setE('مفتاح الأدمن غلط');
        setAk(f.password, true);
        return r.replace('/admin/');
      }
      setBusy(false);
      if (error) return setE(arErr(error, 'تعذّر الاتصال، تأكد من الإنترنت'));
      if (!data?.t) return setE('المفتاح غلط');
      await setAk(data.t);
      return r.replace('/admin/');
    }
    setBusy(true); try { const m = await (mode === 'in' ? signIn() : signUp()); if (m) setE(m); } catch (x) { setE(arErr(x, 'تعذّر الاتصال، تأكد من الإنترنت')); } setBusy(false);
  };
  const set = (k) => (x) => setF({ ...f, [k]: x.target.value });
  if (boot) return (<main style={{ maxWidth: 420 }}><div className="hero"><img src={`${BASE}/icons/logo.png`} alt="Anas Optics" width="200" height="200" className="logo" /><p>جاري الفتح…</p></div></main>);
  return (<main style={{ maxWidth: 420 }}><div className="hero"><img src={`${BASE}/icons/logo.png`} alt="Anas Optics" width="200" height="200" className="logo" /><p>أهلاً بك في أنس للبصريات</p></div>
    <div className="chips"><button className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>دخول</button>
      <button className={mode === 'up' ? 'on' : ''} onClick={() => setMode('up')}>حساب جديد</button>
      <button className={mode === 'admin' ? 'on' : ''} onClick={() => setMode('admin')}>الإدارة</button></div>
    <form className="card" onSubmit={go}>
      {mode === 'up' && <><label><Store className="ic" /> اسم المحل</label><input value={f.name} onChange={set('name')} /></>}
      {mode !== 'admin' && <><label><Phone className="ic" /> رقم واتساب المحل</label><input inputMode="tel" dir="ltr" value={f.whatsapp} onChange={set('whatsapp')} placeholder="07xxxxxxxxx" /></>}
      <label><Lock className="ic" /> {mode === 'admin' ? 'مفتاح الإدارة (مدير أو مشرف)' : 'كلمة السر'}</label><input type="password" value={f.password} onChange={set('password')} />
      {e && <p className="err">{e}</p>}<br /><button style={{ width: '100%' }} disabled={busy}>{mode === 'up' ? 'تسجيل' : 'دخول'}</button>
      {mode === 'in' && <p className="m forgot">نسيت كلمة السر؟ <a href="https://wa.me/9647736429201" target="_blank" rel="noreferrer">راسل الإدارة</a></p>}</form>
    <p className="foot"><Link href="/privacy/">سياسة الخصوصية</Link></p>
    <Credit /></main>);
}
