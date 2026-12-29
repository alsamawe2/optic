'use client';
import { useState } from 'react';
import { STATUS, groupBatches, shortOf } from '@/lib/status';
import { TYPES, countText } from '@/lib/lenses';
import { sb, arErr } from '@/lib/supabase';
import { Check, X, Chev } from '../icons';
import Line, { TypeGroups } from '../line';
import EditOrder from './edit';
import { deliveryLabel } from '@/lib/delivery';
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const CHIPS = [['all', 'الكل'], ['new', 'قيد المراجعة'], ['baghdad', 'بانتظار قرارك'], ['available', 'متوفر']];
export default function History({ hist, f, setF, reload, setErr, onToast, more, older, onOlder, onAgain }) {
  const [editing, setEditing] = useState(null), [open, setOpen] = useState({}), [range, setRange] = useState('all'), [type, setType] = useState('');
  const answer = async (id, yes) => {
    const { error } = await sb.rpc('shop_answer_order', { p_id: id, p_confirm: yes });
    error ? setErr(arErr(error, 'تعذّر حفظ قرارك، حاول مرة ثانية')) : reload();
  };
  const edit = (o) => <button className="ed" onClick={() => setEditing([o])}>✎ تعديل</button>;   // عدسة بغداد: يبدّل الدرجة/العدد/اللون وترجع للمراجعة
  const from = range === 'day' ? startOfDay() : range === 'week' ? Date.now() - 7 * 864e5 : 0;
  const all = groupBatches(hist.filter((o) => new Date(o.created_at).getTime() >= from && (!type || o.type === type)));
  const groups = all.filter((g) => f === 'all' || g.some((o) => o.status === f));
  return (<>
    <div className="filters">
      <select value={range} onChange={(e) => setRange(e.target.value)}><option value="all">كل التواريخ</option><option value="day">اليوم</option><option value="week">آخر 7 أيام</option></select>
      <select value={type} onChange={(e) => setType(e.target.value)}><option value="">كل الأنواع</option>{TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
    </div>
    <div className="chips">{CHIPS.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l} ({all.filter((g) => k === 'all' || g.some((o) => o.status === k)).length})</button>)}</div>
    {!groups.length && <div className="card"><p className="m">لا توجد طلبات{f !== 'all' || type || range !== 'all' ? ' بهذه الفلاتر' : ''}</p></div>}
    {groups.map((g, i) => {
      const b = g[0].batch, ask = g.some((o) => o.status === 'baghdad'), isOpen = open[b] ?? (ask || i === 0);
      const cnt = Object.keys(STATUS).map((k) => [k, g.filter((o) => o.status === k).length]).filter(([, n]) => n);
      return (<div className="card acc" key={b}>
        <button className="acc-h" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [b]: !isOpen })}>
          <span className="grow"><b>{new Date(g[0].created_at).toLocaleDateString('ar-IQ')}</b><span className="m"> · {new Date(g[0].created_at).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })} · {countText(g, () => 1)}</span></span>
          {g[0].delivery && <span className={'chip dl ' + g[0].delivery} title={deliveryLabel(g[0].delivery)}>🚚</span>}
          {cnt.map(([k, n]) => <span key={k} className={'chip ' + STATUS[k].cls}>{n}</span>)}
          <Chev className={'chev' + (isOpen ? ' up' : '')} />
        </button>
        {isOpen && <div className="acc-b">
          <div className="hacts">{g.some((o) => o.status === 'new') && <button className="sec sm editb" onClick={() => setEditing(hist.filter((o) => o.batch === b))}>✎ تعديل الطلب</button>}
            <button className="sec sm againb" onClick={() => onAgain(hist.filter((o) => o.batch === b))}>↻ اطلبه مرة ثانية</button></div>
          {g[0].delivery && <p className="dl-line">🚚 {deliveryLabel(g[0].delivery)}</p>}
          {ask && <p className="note-bag">بعض العدسات ناقصة وتنطلب من بغداد. اضغط <b>تثبيت</b> حتى نطلب النقص من بغداد، أو <b>إلغاء</b>. إذا جزء منها متوفر، الإلغاء يشيل النقص فقط والمتوفر يبقى. و<b>تعديل</b> يغيّر الدرجة أو العدد وترجع العدسة للإدارة تراجعها.</p>}
          <TypeGroups rows={g}>{(o) => (
            <li key={o.id} className={'item ' + STATUS[o.status].cls}>
              <Line o={o} />
              <div className="side"><span className={'chip ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span>
                {o.status === 'baghdad' && (shortOf(o) < o.qty
                  ? <div className="seg"><button className="go" onClick={() => answer(o.id, true)}><Check /> تثبيت النقص ({shortOf(o)})</button><button className="no" onClick={() => answer(o.id, false)}><X /> إلغاء النقص</button>{edit(o)}</div>
                  : <div className="seg"><button className="go" onClick={() => answer(o.id, true)}><Check /> تثبيت</button><button className="no" onClick={() => answer(o.id, false)}><X /> إلغاء</button>{edit(o)}</div>)}</div>
            </li>)}</TypeGroups>
        </div>}
      </div>); })}
    {more && <button className="sec" style={{ width: '100%', marginTop: 8 }} disabled={older} onClick={onOlder}>{older ? 'جاري التحميل…' : 'عرض طلبات أقدم'}</button>}
    {editing && <EditOrder lines={editing} one={editing.length === 1 && editing[0].status === 'baghdad'} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); onToast?.('تم تعديل الطلب'); }} />}
  </>);
}
