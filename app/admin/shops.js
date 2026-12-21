'use client';
import { useMemo, useState } from 'react';
import { sb, tempClient, emailOf } from '@/lib/supabase';
import { normPhone, sortLenses } from '@/lib/lenses';
import { STATUS, groupBatches } from '@/lib/status';
import { Edit, Trash, Info, Ban, Play, Search, Plus } from '../icons';
import Line, { TypeGroups } from '../line';
import { deliveryLabel } from '@/lib/delivery';
import Modal from '../modal';
const fmtDate = (d) => new Date(d).toLocaleDateString('ar-IQ');

export default function AdminShops({ shops, rows, call, reload, setE, isAdmin = true }) {
  const [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [add, setAdd] = useState(false), [edit, setEdit] = useState(null), [info, setInfo] = useState(null);
  const stats = useMemo(() => {
    const m = {}; groupBatches(rows).forEach((g) => { const id = g[0].shop_id; (m[id] ||= { n: 0, last: g[0].created_at }).n++; });
    return m;
  }, [rows]);
  const list = shops.filter((s) => (flt === 'all' || (flt === 'off') === s.disabled) &&
    (!q.trim() || s.name.toLowerCase().includes(q.trim().toLowerCase()) || (q.replace(/\D/g, '') && s.whatsapp.includes(q.replace(/\D/g, '')))));
  const act = async (fn, args) => { if (await call(fn, args)) reload(); };
  const del = (s) => confirm(`حذف "${s.name}" نهائياً مع كل طلباته؟`) && act('admin_delete_shop', { p_id: s.id });
  const toggle = (s) => confirm(s.disabled ? `إعادة تفعيل "${s.name}"؟` : `تعطيل "${s.name}"؟ ما يقدر يدخل ولا يرسل طلبات، وتبقى بياناته.`) && act('admin_set_shop_disabled', { p_id: s.id, p_disabled: !s.disabled });

  return (<>
    <div className="filters">
      <label className="search"><Search /><input placeholder="بحث باسم المحل أو رقمه" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <button className="sm" style={{ flex: '0 0 auto' }} onClick={() => setAdd(true)}><Plus /> إضافة محل</button>
    </div>
    <div className="chips">
      {[['all', 'الكل'], ['on', 'فعّال'], ['off', 'معطّل']].map(([k, l]) => <button key={k} className={flt === k ? 'on' : ''} onClick={() => setFlt(k)}>{l} ({shops.filter((s) => k === 'all' || (k === 'off') === s.disabled).length})</button>)}
    </div>
    <div className="card"><ul className="rows">
      {!list.length && <li className="m">لا توجد محلات</li>}
      {list.map((s) => { const st = s.orders != null ? (s.orders > 0 ? { n: s.orders, last: s.last_order } : null) : stats[s.id]; return (
        <li key={s.id} className={'item shop' + (s.disabled ? ' off' : '')}>
          <span className="avatar">{s.name.trim().charAt(0)}</span>
          <div className="grow"><b>{s.name}</b>{s.disabled && <span className="chip s-can" style={{ marginInlineStart: 6 }}>معطّل</span>}
            <div><a dir="ltr" className="m" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">{s.whatsapp}</a></div>
            <div className="m">{st ? `${st.n} طلب · آخر طلب ${fmtDate(st.last)}` : 'بدون طلبات'}</div></div>
          <div className="icons">
            <button className="ib" title="تفاصيل" aria-label="تفاصيل" onClick={() => setInfo(s)}><Info /></button>
            <button className="ib" title="تعديل" aria-label="تعديل" onClick={() => setEdit(s)}><Edit /></button>
            {isAdmin && <button className="ib" title={s.disabled ? 'تفعيل' : 'تعطيل'} aria-label="تعطيل" onClick={() => toggle(s)}>{s.disabled ? <Play /> : <Ban />}</button>}
            {isAdmin && <button className="ib danger" title="حذف" aria-label="حذف" onClick={() => del(s)}><Trash /></button>}</div>
        </li>); })}
    </ul></div>
    {add && <AddModal onClose={() => setAdd(false)} onDone={() => { setAdd(false); reload(); }} call={call} setE={setE} />}
    {edit && <EditModal s={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} call={call} />}
    {info && <InfoModal s={info} rows={rows.filter((o) => o.shop_id === info.id)} onClose={() => setInfo(null)} />}
  </>);
}

function AddModal({ onClose, onDone, call, setE }) {
  const [f, setF] = useState({ name: '', whatsapp: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (k) => (x) => setF({ ...f, [k]: x.target.value });
  const save = async () => {
    const wa = normPhone(f.whatsapp);
    if (!f.name.trim() || wa.length < 10 || f.password.length < 6) return setErr('الاسم + رقم واتساب صحيح + كلمة سر 6 أحرف على الأقل');
    setBusy(true); setErr('');
    const { data, error } = await tempClient().auth.signUp({ email: emailOf(wa), password: f.password });
    if (error || !data.user?.identities?.length) { setBusy(false); return setErr(error && !/already/i.test(error.message) ? error.message : 'الرقم مسجل مسبقاً'); }
    const ok = await call('admin_add_shop', { p_id: data.user.id, p_name: f.name.trim(), p_whatsapp: wa });
    setBusy(false); ok ? onDone() : setErr('تعذر حفظ المحل');
  };
  return (<Modal title="إضافة محل" onClose={onClose}>
    <label>اسم المحل</label><input value={f.name} onChange={set('name')} />
    <label>رقم واتساب المحل</label><input dir="ltr" inputMode="tel" placeholder="07xxxxxxxxx" value={f.whatsapp} onChange={set('whatsapp')} />
    <label>كلمة السر</label><input value={f.password} onChange={set('password')} />
    {err && <p className="err">{err}</p>}
    <div className="mf"><button onClick={save} disabled={busy}>حفظ</button><button className="sec" onClick={onClose}>إلغاء</button></div>
  </Modal>);
}

function EditModal({ s, onClose, onDone, call }) {
  const [f, setF] = useState({ name: s.name, whatsapp: s.whatsapp, password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (k) => (x) => setF({ ...f, [k]: x.target.value });
  const save = async () => {
    const wa = normPhone(f.whatsapp);
    if (!f.name.trim() || wa.length < 10) return setErr('الاسم + رقم واتساب صحيح');
    if (f.password && f.password.length < 6) return setErr('كلمة السر 6 أحرف على الأقل');
    setBusy(true); setErr('');
    if (f.name.trim() !== s.name || wa !== s.whatsapp) {
      if (!(await call('admin_update_shop', { p_id: s.id, p_name: f.name.trim(), p_whatsapp: wa }))) { setBusy(false); return setErr('تعذر الحفظ (الرقم مستخدم لمحل آخر؟)'); }
    }
    if (f.password && !(await call('admin_reset_password', { p_whatsapp: wa, p_password: f.password }))) { setBusy(false); return setErr('تعذر تغيير كلمة السر'); }
    setBusy(false); onDone();
  };
  return (<Modal title={`تعديل: ${s.name}`} onClose={onClose}>
    <label>اسم المحل</label><input value={f.name} onChange={set('name')} />
    <label>رقم واتساب المحل <span className="m">(يغيّر رقم الدخول أيضاً)</span></label><input dir="ltr" inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} />
    <label>كلمة سر جديدة <span className="m">(اتركها فاضية إذا ما تريد تغييرها)</span></label><input value={f.password} onChange={set('password')} />
    {err && <p className="err">{err}</p>}
    <div className="mf"><button onClick={save} disabled={busy}>حفظ</button><button className="sec" onClick={onClose}>إلغاء</button></div>
  </Modal>);
}

function InfoModal({ s, rows, onClose }) {
  const g = groupBatches(rows), by = (k) => rows.filter((o) => o.status === k).length;
  return (<Modal title={s.name} onClose={onClose}>
    <div className="kv"><span>رقم الواتساب</span><a dir="ltr" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">{s.whatsapp}</a></div>
    <div className="kv"><span>تاريخ التسجيل</span><b>{fmtDate(s.created_at)}</b></div>
    <div className="kv"><span>الحالة</span><b>{s.disabled ? 'معطّل' : 'فعّال'}</b></div>
    <div className="kv"><span>عدد الطلبات</span><b>{s.orders ?? g.length}</b></div>
    <div className="kv"><span>آخر طلب</span><b>{s.last_order || g.length ? new Date(s.last_order || g[0][0].created_at).toLocaleString('ar-IQ') : '—'}</b></div>
    <div className="chips" style={{ marginTop: 10 }}>{Object.keys(STATUS).map((k) => by(k) > 0 && <span key={k} className={'chip ' + STATUS[k].cls}>{STATUS[k].label}: {by(k)}</span>)}</div>
    <h3 style={{ margin: '12px 0 4px' }}>آخر الطلبات</h3>
    <div className="mscroll">{!g.length && <p className="m">لا توجد طلبات</p>}
      {g.slice(0, 20).map((b) => (<div key={b[0].batch} style={{ marginBottom: 10 }}><div className="m">{new Date(b[0].created_at).toLocaleString('ar-IQ')}{b[0].delivery ? ` · 🚚 ${deliveryLabel(b[0].delivery)}` : ''}</div>
        <TypeGroups rows={sortLenses(b)}>{(o) => <li key={o.id} className={'item ' + STATUS[o.status].cls}><Line o={o} /><div className="side"><span className={'chip ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span></div></li>}</TypeGroups></div>))}</div>
  </Modal>);
}
