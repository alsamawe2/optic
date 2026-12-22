'use client';
import { useEffect, useMemo, useState } from 'react';
import { sb } from '@/lib/supabase';
import { typeOf, digitsOf } from '@/lib/lenses';
import { STATUS } from '@/lib/status';
import { DELIVERY_FEE } from '@/lib/delivery';
import Modal from '../modal';
import { Search, Chev } from '../icons';

const PERIODS = [['all', 'الكل'], ['month', 'هذا الشهر'], ['30', 'آخر 30 يوم'], ['7', 'آخر 7 أيام']];
const since = (k) => { if (k === 'all') return null; const d = new Date(); if (k === 'month') { d.setDate(1); d.setHours(0, 0, 0, 0); return d.toISOString(); } return new Date(Date.now() - +k * 864e5).toISOString(); };
const num = (v) => Number(v || 0).toLocaleString('en-US');
const monthName = (m) => { const [y, mo] = m.split('-'); return new Date(+y, +mo - 1, 1).toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' }); };
const times = (n) => (n === 1 ? 'توصيل واحد' : n === 2 ? 'توصيلان' : n <= 10 ? `${n} توصيلات` : `${n} توصيلة`);
const day = (d) => (d ? new Date(d).toLocaleDateString('ar-IQ') : '—');
const NEED_SQL = 'الحسابات تحتاج تشغيل ملف supabase/schema.sql الجديد بـ SQL Editor.';

// الحسابات: إجمالي كل محل (طلبات وعدسات). الضغط على محل يفتح ملخصه
export default function Accounts({ adminKey }) {
  const [per, setPer] = useState('all'), [rows, setRows] = useState(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [open, setOpen] = useState(null);
  useEffect(() => {
    let off = false; setRows(null); setErr('');
    sb.rpc('admin_accounts', { p_key: adminKey, p_from: since(per) }).then(({ data, error }) => {
      if (off) return;
      if (error) setErr(error.code === 'PGRST202' ? NEED_SQL : error.message); else setRows(data || []);
    });
    return () => { off = true; };
  }, [per, adminKey]);
  const list = useMemo(() => (rows || []).filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()) || (digitsOf(q) && r.whatsapp.includes(digitsOf(q)))), [rows, q]);
  const tot = useMemo(() => (rows || []).reduce((a, r) => ({ orders: a.orders + +r.orders, lenses: a.lenses + +r.lenses, items: a.items + +(r.items || 0), second: a.second + +r.second_deliveries }), { orders: 0, lenses: 0, items: 0, second: 0 }), [rows]);

  return (<>
    <div className="filters">
      <label className="search"><Search /><input placeholder="بحث باسم المحل أو رقمه" value={q} onChange={(e) => setQ(e.target.value)} /></label>
    </div>
    <div className="chips">{PERIODS.map(([k, l]) => <button key={k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}</div>
    {err && <div className="card"><p className="err">{err}</p></div>}
    {!err && rows === null && <div className="card"><p className="m">جاري التحميل…</p></div>}
    {rows && <>
      <div className="card accsum">
        <div><b>{num(tot.orders)}</b><span>طلب</span></div>
        <div><b>{num(tot.lenses)}</b><span>عدسة</span></div>
        {tot.items > 0 && <div><b>{num(tot.items)}</b><span>قطعة مستلزمات</span></div>}
        <div><b>{rows.filter((r) => +r.orders > 0).length}</b><span>محل نشط</span></div>
        {tot.second > 0 && <div><b>{num(tot.second * DELIVERY_FEE)}</b><span>أجور توصيل (د.ع)</span></div>}
      </div>
      <div className="card"><ul className="rows plain">
        {!list.length && <li className="m">لا توجد محلات</li>}
        {list.map((r) => (<li key={r.shop_id}><button className="accrow" onClick={() => setOpen(r)}>
          <span className="avatar">{r.name.trim().charAt(0)}</span>
          <span className="grow"><span><b>{r.name}</b>{r.disabled && <span className="chip s-can" style={{ marginInlineStart: 6 }}>معطّل</span>}</span><span className="m">{+r.orders ? `آخر طلب ${day(r.last_order)}` : 'بدون طلبات'}</span></span>
          <span className="accnum"><b>{num(r.orders)}</b> طلب<br /><b>{num(r.lenses)}</b> عدسة{+r.items > 0 && <><br /><b>{num(r.items)}</b> قطعة</>}</span>
          <Chev className="chev left" /></button></li>))}
      </ul></div></>}
    {open && <ShopSummary shop={open} per={per} adminKey={adminKey} onClose={() => setOpen(null)} />}
  </>);
}

function ShopSummary({ shop, per, adminKey, onClose }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [copied, setCopied] = useState(false);
  useEffect(() => {
    let off = false;
    sb.rpc('admin_shop_summary', { p_key: adminKey, p_shop: shop.shop_id, p_from: since(per) }).then(({ data, error }) => { if (off) return; error ? setErr(error.code === 'PGRST202' ? NEED_SQL : error.message) : setD(data); });
    return () => { off = true; };
  }, [shop, per, adminKey]);
  const label = PERIODS.find(([k]) => k === per)[1];
  const fee = d ? d.second * DELIVERY_FEE : 0;
  const text = () => d && [`حساب ${shop.name} (${shop.whatsapp})`, `الفترة: ${label}`, `الطلبات: ${num(d.orders)}`, `العدسات: ${num(d.lenses)}${d.cancelled ? ` (ملغاة ${num(d.cancelled)})` : ''}`,
    ...(d.items ? [`المستلزمات: ${num(d.items)} قطعة`] : []),
    ...d.by_type.map((t) => `- ${typeOf(t.type)?.label || t.type}: ${num(t.lenses)}`),
    ...(d.second ? [`التوصيل بعد العصر: ${times(d.second)}: ${num(fee)} د.ع`] : [])].join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt('انسخ الملخص', text()); } };
  return (<Modal title={`ملخص ${shop.name}`} onClose={onClose}>
    {err && <p className="err">{err}</p>}{!err && !d && <p className="m">جاري التحميل…</p>}
    {d && <div className="sumv">
      <p className="m" style={{ margin: 0 }}>الفترة: {label}{d.first_order ? ` · من ${day(d.first_order)} إلى ${day(d.last_order)}` : ''}</p>
      <div className="accsum small"><div><b>{num(d.orders)}</b><span>طلب</span></div><div><b>{num(d.lenses)}</b><span>عدسة</span></div>{d.items > 0 && <div><b>{num(d.items)}</b><span>قطعة</span></div>}{d.cancelled > 0 && <div><b>{num(d.cancelled)}</b><span>ملغاة</span></div>}</div>
      <button className="sec" style={{ width: '100%' }} onClick={copy}>{copied ? 'تم النسخ ✓' : 'نسخ الملخص (للواتساب)'}</button>
      {d.by_type.length > 0 && <><h4>حسب النوع</h4>{d.by_type.map((t) => <div className="kv" key={t.type}><span>{typeOf(t.type)?.label || t.type}</span><b>{num(t.lenses)}</b></div>)}</>}
      {Object.keys(d.by_status).length > 0 && <><h4>حسب الحالة</h4>{Object.entries(d.by_status).map(([k, v]) => <div className="kv" key={k}><span>{STATUS[k]?.label || k}</span><b>{num(v)}</b></div>)}</>}
      {d.second > 0 && <><h4>التوصيل</h4><div className="kv"><span>التوصيل بعد العصر · {times(d.second)}</span><b>{num(fee)} د.ع</b></div></>}
      {d.by_month.length > 0 && <><h4>حسب الشهر</h4>{d.by_month.map((m) => <div className="kv" key={m.month}><span>{monthName(m.month)}</span><b>{num(m.orders)} طلب · {num(m.lenses)} عدسة</b></div>)}</>}
    </div>}
  </Modal>);
}
