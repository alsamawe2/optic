'use client';
import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';
import { STATUS, groupBatches, lineText } from '@/lib/status';
import Line from '../line';
import { Check } from '../icons';
export default function AdminOrders({ adminKey, setE }) {
  const [rows, setRows] = useState([]), [f, setF] = useState('new'), [copied, setCopied] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await sb.rpc('admin_list_orders', { p_key: adminKey });
    error ? setE(error.message) : setRows(data || []);
  }, [adminKey, setE]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  const set = async (ids, status) => {
    const { error } = await sb.rpc('admin_set_order_status', { p_key: adminKey, p_ids: ids, p_status: status });
    error ? setE(error.message) : load();
  };
  const all = groupBatches(rows);
  const isNew = (g) => g.some((o) => o.status === 'new'), isBag = (g) => g.some((o) => o.status === 'baghdad' || o.status === 'confirmed');
  const shown = all.filter((g) => f === 'all' || (f === 'new' ? isNew(g) : isBag(g)));
  const confirmed = rows.filter((o) => o.status === 'confirmed');
  const copy = async () => {
    const t = confirmed.map((o) => `${o.shop_name}: ${lineText(o)}`).join('\n');
    try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt('انسخ القائمة', t); }
  };
  return (<>
    <div className="chips">
      <button className={f === 'new' ? 'on' : ''} onClick={() => setF('new')}>بانتظار المراجعة ({all.filter(isNew).length})</button>
      <button className={f === 'bag' ? 'on' : ''} onClick={() => setF('bag')}>طلب بغداد ({all.filter(isBag).length})</button>
      <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>الكل</button>
    </div>
    {f === 'bag' && <div className="card"><button className="sec" onClick={copy} disabled={!confirmed.length}>{copied ? 'تم النسخ' : `نسخ قائمة بغداد المثبّتة (${confirmed.length})`}</button></div>}
    {!shown.length && <p className="m">لا توجد طلبات</p>}
    {shown.map((g) => (<div className="card" key={g[0].batch}>
      <div className="row" style={{ alignItems: 'center' }}>
        <div><b>{g[0].shop_name}</b> · <a dir="ltr" href={`https://wa.me/${g[0].shop_whatsapp}`} target="_blank" rel="noreferrer">{g[0].shop_whatsapp}</a>
          <div className="m">{new Date(g[0].created_at).toLocaleString('ar-IQ')}</div></div>
        {g.some((o) => o.status === 'new') && <button className="sm" style={{ flex: '0 0 auto' }} onClick={() => set(g.filter((o) => o.status === 'new').map((o) => o.id), 'available')}><Check /> الكل متوفر</button>}
      </div>
      <ul className="rows">{g.map((o) => (<li key={o.id} className={'item ' + STATUS[o.status].cls}>
        <Line o={o} />
        <div className="side"><span className={'chip ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span>
          {['new', 'available', 'baghdad'].includes(o.status) && <div className="acts">
            <button className={'sm ' + (o.status === 'available' ? '' : 'sec')} onClick={() => set([o.id], 'available')}>متوفر</button>
            <button className={'sm ' + (o.status === 'baghdad' ? 'bag' : 'sec')} onClick={() => set([o.id], 'baghdad')}>بغداد</button></div>}</div>
      </li>))}</ul>
    </div>))}
  </>);
}
