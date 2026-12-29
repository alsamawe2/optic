'use client';
import { useMemo, useState } from 'react';
import Modal from '../modal';
import Line, { TypeHead } from '../line';
import { sb, arErr } from '@/lib/supabase';
import { COLORS, typeOf, byType, fmt, SPH, CYL, ADD, RANGE, valid, qtyErr, qtyVal, normDigits } from '@/lib/lenses';
import { Trash, Truck } from '../icons';

const opt = (v) => <option key={v} value={v}>{fmt(v)}</option>;
// تعديل الطلب: فقط السطور اللي بعدها قيد المراجعة (new). السطور اللي راجعتها الإدارة تظهر للقراءة فقط.
// الحفظ عبر دالة shop_edit_order اللي تتحقق من الصلاحية والحالة بقاعدة البيانات (ما نعتمد على الواجهة فقط).
// one = عدسة وحدة بحالة بغداد (shop_change_order): بعد التعديل ترجع «قيد المراجعة»
export default function EditOrder({ lines, one, onClose, onSaved }) {
  const batch = lines[0].batch, editable = one ? lines : lines.filter((o) => o.status === 'new');
  const [d, setD] = useState(() => Object.fromEntries(editable.map((o) => [o.id, { sph: +o.sph, cyl: +o.cyl, axis: o.axis == null ? '' : String(o.axis), add: +o.add_pw, qty: String(o.qty), color: o.color || '', del: false }])));
  const was = lines[0].delivery === 'second';
  const [delivery, setDelivery] = useState(was), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (id, patch) => { setErr(''); setD((s) => ({ ...s, [id]: { ...s[id], ...patch } })); };
  const groups = useMemo(() => byType(lines), [lines]);

  const save = async () => {
    setErr('');
    const out = []; let remaining = lines.length - editable.length;
    for (const o of editable) {
      const x = d[o.id], t = typeOf(o.type);
      if (x.del) { out.push({ id: o.id, delete: true }); continue; }
      remaining++;
      const qe = qtyErr(x.qty); if (qe) return setErr(`${t.label}: ${qe}`);
      let axis = null;
      if (t.hasAxis && x.cyl !== 0) { axis = Number(x.axis); if (x.axis === '' || !valid(axis, RANGE.axis)) return setErr(`${t.label}: اكتب المحور (AXIS) من 0 إلى 180`); }
      const qty = qtyVal(x.qty);
      if (x.sph !== +o.sph || x.cyl !== +o.cyl || axis !== (o.axis ?? null) || x.add !== +o.add_pw || qty !== o.qty || x.color !== (o.color || '')) out.push({ id: o.id, sph: x.sph, cyl: x.cyl, axis, add_pw: t.hasAdd ? x.add : 0, qty, ...(t.kind === 'contact' && { color: x.color }) });
    }
    if (remaining === 0) return setErr('لازم يبقى سطر واحد على الأقل بالطلب');
    const dChanged = delivery !== was;
    if (!out.length && !dChanged) return onClose();   // ما تغيّر شي
    setBusy(true);
    const { error } = one ? await sb.rpc('shop_change_order', { p_line: out[0] }) : await sb.rpc('shop_edit_order', { p_batch: batch, p_lines: out, p_delivery: delivery ? 'second' : null, p_set_delivery: dChanged });
    setBusy(false);
    if (error) return setErr(error.code === 'PGRST202' ? 'التعديل يحتاج تحديث قاعدة البيانات (ملف schema.sql)' : arErr(error, 'تعذّر حفظ التعديل، حاول مرة ثانية'));
    onSaved();
  };

  return (<Modal title={one ? 'تعديل العدسة' : 'تعديل الطلب'} onClose={onClose}>
    <p className="m" style={{ margin: 0 }}>{one ? 'بعد الحفظ ترجع العدسة كلها للإدارة حتى تراجعها من جديد.' : 'تكدر تعدّل العدسات اللي بعدها قيد المراجعة فقط. اللي راجعتها الإدارة ما تنعدّل.'}</p>
    {groups.map(([type, rs]) => (<div className="tg" key={type}><TypeHead type={type} />
      {rs.map((o) => {
        const x = d[o.id], t = typeOf(o.type);
        if (!x) return <div className="el-ro" key={o.id}><Line o={o} /><span className="m">تمت مراجعتها: لا يمكن تعديلها</span></div>;
        return (<div className={'el' + (x.del ? ' gone' : '')} dir="ltr" key={o.id}>
          {t.kind !== 'item' && <label>SPH<select value={x.sph} disabled={x.del} onChange={(e) => set(o.id, { sph: +e.target.value })}>{SPH.map(opt)}</select></label>}
          {!t.kind && <label>CYL<select value={x.cyl} disabled={x.del} onChange={(e) => set(o.id, { cyl: +e.target.value, ...(+e.target.value === 0 && { axis: '' }) })}>{CYL.map(opt)}</select></label>}
          {t.hasAxis && <label>AXIS<input inputMode="numeric" aria-label="AXIS" value={x.axis} disabled={x.del || x.cyl === 0} placeholder={x.cyl === 0 ? '—' : '0-180'} onChange={(e) => set(o.id, { axis: normDigits(e.target.value) })} /></label>}
          {t.hasAdd && <label>ADD<select value={x.add} disabled={x.del} onChange={(e) => set(o.id, { add: +e.target.value })}>{ADD.map(opt)}</select></label>}
          {t.kind === 'contact' && <label>اللون<select aria-label="اللون" value={x.color} disabled={x.del} onChange={(e) => set(o.id, { color: e.target.value })}><option value="">—</option>{[...new Set([...COLORS.map(([n]) => n), ...(o.color ? [o.color] : [])])].map((n) => <option key={n}>{n}</option>)}</select></label>}
          <label>العدد<input inputMode="numeric" aria-label="العدد" maxLength={3} placeholder="1" value={x.qty} disabled={x.del} onFocus={(e) => e.target.select()} onChange={(e) => set(o.id, { qty: normDigits(e.target.value) })} /></label>
          {!one && <button type="button" className="ib sm-ib danger" aria-label={x.del ? 'تراجع عن الحذف' : 'حذف العدسة'} title={x.del ? 'تراجع' : 'حذف'} onClick={() => set(o.id, { del: !x.del })}>{x.del ? '↺' : <Trash />}</button>}
        </div>);
      })}</div>))}
    {!one && <div className="dlv" style={{ marginTop: 12 }}><label className="chk"><input type="checkbox" checked={delivery} onChange={(e) => { setErr(''); setDelivery(e.target.checked); }} /><Truck className="ic" /> طلب توصيل مباشر<small className="fee">بعد العصر · 3000 د.ع</small></label></div>}
    {err && <p className="err">{err}</p>}
    <div className="mf"><button disabled={busy} onClick={save}>{busy ? 'جاري الحفظ…' : 'حفظ التعديل'}</button><button className="sec" onClick={onClose}>إلغاء</button></div>
  </Modal>);
}
