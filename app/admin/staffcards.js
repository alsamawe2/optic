'use client';
import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';
import { Trash } from '../icons';

const gen = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, (x) => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 54]).join(''); };
const msg = (e, f) => (/[\u0600-\u06FF]/.test(e?.message || '') ? e.message : f);

// ===== بطاقات المدير فقط (تظهر بالإعدادات): المشرفون، تغيير مفتاح المدير، وضع الموافقة =====
export function StaffCard({ adminKey }) {
  const [list, setList] = useState(null), [name, setName] = useState(''), [k, setK] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => sb.rpc('admin_staff_list', { p_key: adminKey }).then(({ data, error }) => { if (!error) setList(data || []); else setList(null); }), [adminKey]);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    const { error } = await sb.rpc('admin_staff_add', { p_key: adminKey, p_name: name, p_new_key: k });
    setBusy(false);
    if (error) return setErr(error.code === 'PGRST202' ? 'شغّل ملف schema.sql الجديد أولاً' : msg(error, 'تعذّرت الإضافة'));
    setOk(`أُضيف المشرف «${name.trim()}». سلّمه المفتاح: ${k}`); setName(''); setK(''); load();
  };
  const del = async (s) => { if (!confirm(`حذف المشرف «${s.name}»؟ يطلع من لوحته فوراً.`)) return; const { error } = await sb.rpc('admin_staff_delete', { p_key: adminKey, p_id: s.id }); if (error) setErr(msg(error, 'تعذّر الحذف')); else load(); };
  return (<div className="card"><b>المشرفون</b>
    <p className="m" style={{ margin: '2px 0 8px' }}>المشرف يتابع الطلبات ويضيف ويعدّل المحلات والطلبات، لكن ما يشوف الحسابات وما يحذف أو يعطّل محل.</p>
    {list && <ul className="rows plain">{!list.length && <li className="m">ما أكو مشرفين بعد</li>}{list.map((s) => (<li key={s.id} className="srow"><span className="grow"><b>{s.name}</b></span>
      <button className="ib sm-ib danger" aria-label="حذف المشرف" title="حذف" onClick={() => del(s)}><Trash /></button></li>))}</ul>}
    <form onSubmit={add} className="staff-add">
      <input placeholder="اسم المشرف" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="keyrow"><input dir="ltr" placeholder="مفتاح المشرف (10 أحرف أو أكثر)" value={k} onChange={(e) => setK(e.target.value)} autoComplete="off" />
        <button type="button" className="sec" onClick={() => setK(gen())}>توليد</button></div>
      <button disabled={busy || !name.trim() || k.length < 10}>إضافة مشرف</button>
    </form>
    {err && <p className="err">{err}</p>}{ok && <p className="m" style={{ color: '#15803d', fontWeight: 700 }}>{ok}</p>}
  </div>);
}

export function KeyCard({ adminKey, onDone }) {
  const [k, setK] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    const { error } = await sb.rpc('admin_change_key', { p_key: adminKey, p_new: k });
    setBusy(false);
    if (error) return setErr(error.code === 'PGRST202' ? 'شغّل ملف schema.sql الجديد أولاً' : msg(error, 'تعذّر تغيير المفتاح'));
    setOk('تم تغيير مفتاح المدير. باقي الجلسات (والمشرفون الداخلين) انتهت.'); setK(''); onDone?.();
  };
  return (<div className="card"><b>مفتاح المدير</b>
    <p className="m" style={{ margin: '2px 0 8px' }}>اختر مفتاح طويل (12 حرف أو أكثر). إذا مفتاحك الحالي قصير غيّره.</p>
    <form onSubmit={go} className="staff-add"><div className="keyrow"><input dir="ltr" placeholder="مفتاح المدير الجديد" value={k} onChange={(e) => setK(e.target.value)} autoComplete="off" />
      <button type="button" className="sec" onClick={() => setK(gen())}>توليد</button></div>
      <button disabled={busy || k.length < 12}>تغيير المفتاح</button></form>
    {k && <p className="m" dir="ltr" style={{ textAlign: 'start' }}>المفتاح اللي بتحفظه: <b>{k}</b></p>}
    {err && <p className="err">{err}</p>}{ok && <p className="m" style={{ color: '#15803d', fontWeight: 700 }}>{ok}</p>}
  </div>);
}

export function ApproveCard({ adminKey, on, onChange }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const flip = async () => {
    setBusy(true); setErr('');
    const { error } = await sb.rpc('admin_set_approve_new', { p_key: adminKey, p_on: !on });
    setBusy(false);
    if (error) return setErr(error.code === 'PGRST202' ? 'شغّل ملف schema.sql الجديد أولاً' : msg(error, 'تعذّر الحفظ'));
    onChange(!on);
  };
  return (<div className="card"><b>موافقة المحلات الجديدة</b>
    <p className="m" style={{ margin: '2px 0 8px' }}>{on ? 'مفعّلة: أي محل يسجّل بنفسه ينتظر موافقتك (من تبويب المحلات ← تفعيل).' : 'مطفية: أي محل يسجّل يكدر يرسل طلبات مباشرة.'}</p>
    <button className={on ? 'sec' : ''} disabled={busy} onClick={flip}>{on ? 'إيقاف الموافقة' : 'تفعيل الموافقة'}</button>
    {err && <p className="err">{err}</p>}</div>);
}
