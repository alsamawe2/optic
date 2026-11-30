'use client';
import { STATUS, groupBatches } from '@/lib/status';
import { sb } from '@/lib/supabase';
import { Check } from '../icons';
import Line from '../line';
export default function History({ hist, reload, setErr }) {
  const answer = async (id, yes) => {
    const { error } = await sb.rpc('shop_answer_order', { p_id: id, p_confirm: yes });
    error ? setErr(error.message) : reload();
  };
  const groups = groupBatches(hist);
  if (!groups.length) return <div className="card"><p className="m">لا توجد طلبات</p></div>;
  return groups.map((g) => (
    <div className="card" key={g[0].batch}>
      <div className="m">{new Date(g[0].created_at).toLocaleString('ar-IQ')}</div>
      {g.some((o) => o.status === 'baghdad') && <p className="note-bag">بعض العدسات غير متوفرة وتنطلب من بغداد. اضغط <b>تثبيت</b> إذا تريدها، أو <b>إلغاء</b>.</p>}
      <ul className="rows">{g.map((o) => (
        <li key={o.id} className={'item ' + STATUS[o.status].cls}>
          <Line o={o} />
          <div className="side"><span className={'chip ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span>
            {o.status === 'baghdad' && <div className="acts"><button className="sm" onClick={() => answer(o.id, true)}><Check /> تثبيت</button> <button className="sec sm" onClick={() => answer(o.id, false)}>إلغاء</button></div>}</div>
        </li>))}</ul>
    </div>));
}
