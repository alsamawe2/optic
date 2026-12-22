'use client';
import { useMemo, useState } from 'react';
import { STATUS, groupBatches, lineText, shortOf } from '@/lib/status';
import { TYPES, sortLenses, lensCmp, digitsOf, countText } from '@/lib/lenses';
import { Search, Ban, Trash, Chev } from '../icons';
import Line, { TypeGroups } from '../line';
import { deliveryLabel } from '@/lib/delivery';
import Modal from '../modal';
const ver = (o) => (o.updated_at ? { p_ver: o.updated_at } : {});   // آخر تحديث شافته الواجهة: السيرفر يرفض إذا تغيّر السطر بعدها
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
export default function AdminOrders({ rows, call, reload, f, setF, onAll, isAdmin = true }) {
  const [open, setOpen] = useState({}), [q, setQ] = useState(''), [range, setRange] = useState('all'), [type, setType] = useState(''), [copied, setCopied] = useState(false), [cancel, setCancel] = useState(null);
  const act = async (fn, args) => { if (await call(fn, args)) reload(); else reload(); };   // حتى لو فشل (مثلاً السطر تغيّر) نحدّث العرض

  // كل السطور اللي بعدها قيد المراجعة بهذا الطلب = متوفرة، بضغطة وحدة. أحدث وقت شفناه يكفي: السيرفر يرفض إذا المحل عدّل بعده
  const allOk = (g) => { const n = g.filter((o) => o.status === 'new'), last = n.reduce((a, o) => (!a.updated_at || o.updated_at > a.updated_at ? o : a), n[0]);
    return act('admin_set_order_status', { p_ids: n.map((o) => o.id), p_status: 'available', ...ver(last) }); };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase(), d = digitsOf(s);
    const from = range === 'day' ? startOfDay() : range === 'week' ? Date.now() - 7 * 864e5 : 0;
    return rows.filter((o) => new Date(o.created_at).getTime() >= from && (!type || o.type === type) &&
      (!s || o.shop_name.toLowerCase().includes(s) || (d && o.shop_whatsapp.includes(d))));
  }, [rows, q, range, type]);
  const all = groupBatches(filtered);
  const isNew = (g) => g.some((o) => o.status === 'new'), isBag = (g) => g.some((o) => o.status === 'baghdad' || o.status === 'confirmed');
  const shown = all.filter((g) => f === 'all' || (f === 'new' ? isNew(g) : isBag(g)));
  const byShop = (() => { const m = new Map(); shown.forEach((g) => { const id = g[0].shop_id; if (!m.has(id)) m.set(id, { id, name: g[0].shop_name, wa: g[0].shop_whatsapp, batches: [] }); m.get(id).batches.push(g); }); return [...m.values()]; })();
  const confirmed = filtered.filter((o) => o.status === 'confirmed');
  const copy = async () => {
    const t = [...confirmed].sort((a, b) => a.shop_name.localeCompare(b.shop_name, 'ar') || a.type.localeCompare(b.type) || lensCmp(a, b))   // بكل محل: النوع ثم السفير/السلندر/المركّب تصاعدياً
      .map((o) => `${o.shop_name}: ${lineText(o, shortOf(o))}`).join('\n');   // الكمية = النقص المطلوب من بغداد
    try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt('انسخ القائمة', t); }
  };
  const delIds = (ids, what) => confirm(`حذف ${what} نهائياً؟`) && act('admin_delete_orders', { p_ids: ids });

  return (<>
    <div className="filters">
      <label className="search"><Search /><input placeholder="بحث باسم المحل أو رقمه" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <select value={range} onChange={(e) => { setRange(e.target.value); if (e.target.value === 'old') onAll(); }}><option value="all">آخر 30 يوم</option><option value="day">اليوم</option><option value="week">آخر 7 أيام</option><option value="old">كل السجل</option></select>
      <select value={type} onChange={(e) => setType(e.target.value)}><option value="">كل الأنواع</option>{TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
    </div>
    <div className="chips">
      <button className={f === 'new' ? 'on' : ''} onClick={() => setF('new')}>بانتظار المراجعة ({all.filter(isNew).length})</button>
      <button className={f === 'bag' ? 'on' : ''} onClick={() => setF('bag')}>طلب بغداد ({all.filter(isBag).length})</button>
      <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>الكل ({all.length})</button>
    </div>
    {f === 'bag' && <div className="card"><button className="sec" onClick={copy} disabled={!confirmed.length}>{copied ? 'تم النسخ' : `نسخ قائمة بغداد المثبّتة (${confirmed.length})`}</button></div>}
    {!shown.length && <div className="card"><p className="m">لا توجد طلبات{q || type || !['all', 'old'].includes(range) ? ' بهذه الفلاتر' : ''}</p></div>}
    {byShop.map((sh) => {
      const lines = sh.batches.flat(), nNew = lines.filter((o) => o.status === 'new').length, nBag = lines.filter((o) => o.status === 'baghdad').length;
      const isOpen = open[sh.id] ?? nNew > 0;
      return (<div className="card acc" key={sh.id}>
        <button className="acc-h" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [sh.id]: !isOpen })}>
          <span className="avatar">{sh.name.trim().charAt(0)}</span>
          <span className="grow"><b>{sh.name}</b><span className="m"> · {countText(lines, () => 1)}</span></span>
          {nNew > 0 && <i className="badge">{nNew} جديد</i>}{nBag > 0 && <i className="badge bag">{nBag} بغداد</i>}
          <Chev className={'chev' + (isOpen ? ' up' : '')} />
        </button>
        {isOpen && <div className="acc-b">
          <div className="m">واتساب: <a dir="ltr" href={`https://wa.me/${sh.wa}`} target="_blank" rel="noreferrer">{sh.wa}</a></div>
          {sh.batches.map((g) => (<div key={g[0].batch}>
            <div className="batch-h"><span className="m">{new Date(g[0].created_at).toLocaleString('ar-IQ')}</span>{g[0].delivery && <span className={'chip dl ' + g[0].delivery}>🚚 {deliveryLabel(g[0].delivery)}</span>}
              {g.filter((o) => o.status === 'new').length > 1 && <button className="sm allok" onClick={() => allOk(g)}>الكل متوفر ({g.filter((o) => o.status === 'new').length})</button>}
              {isAdmin && <button className="ib sm-ib danger" title="حذف الطلب كله" aria-label="حذف الطلب كله" onClick={() => delIds(g.map((o) => o.id), 'هذا الطلب بكل عدساته')}><Trash /></button>}</div>
            <TypeGroups rows={sortLenses(g)}>{(o) => (<li key={o.id} className={'item ' + STATUS[o.status].cls}>
              <Line o={o} />
              <div className="side">
                {['new', 'available', 'baghdad'].includes(o.status)
                  ? <div className="seg" role="group" aria-label="التوفر">
                      <button className={o.status === 'available' ? 'on ok' : ''} onClick={() => o.status !== 'available' && act('admin_set_order_status', { p_ids: [o.id], p_status: 'available', ...ver(o) })}>متوفر</button>
                      <button className={o.status === 'baghdad' ? 'on bag' : ''} onClick={() => o.status !== 'baghdad' && act('admin_set_order_status', { p_ids: [o.id], p_status: 'baghdad', ...ver(o) })}>بغداد</button></div>
                  : null}
                {o.status === 'baghdad' && <ShortEdit key={o.short_qty} o={o} onSave={(n) => act('admin_set_order_status', { p_ids: [o.id], p_status: 'baghdad', p_short: n, ...ver(o) })} />}
                {!['new', 'available', 'baghdad'].includes(o.status) && <span className={'chip ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span>}
                <div className="acts">
                  {o.status !== 'cancelled' && <button className="ib sm-ib" title="إلغاء مع ملاحظة" aria-label="إلغاء" onClick={() => setCancel(o)}><Ban /></button>}
                  {isAdmin && <button className="ib sm-ib danger" title="حذف" aria-label="حذف" onClick={() => delIds([o.id], 'هذه العدسة')}><Trash /></button>}</div>
              </div>
            </li>)}</TypeGroups></div>))}
        </div>}
      </div>); })}
    {cancel && <CancelModal o={cancel} onClose={() => setCancel(null)} onSave={async (note) => { if (await call('admin_cancel_orders', { p_ids: [cancel.id], p_note: note })) { setCancel(null); reload(); } }} />}
  </>);
}
function CancelModal({ o, onClose, onSave }) {
  const [note, setNote] = useState('');
  return (<Modal title="إلغاء العدسة" onClose={onClose}>
    <div className="card" style={{ margin: 0 }}><Line o={o} withType /></div>
    <label>ملاحظة تظهر لصاحب المحل (اختياري)</label>
    <textarea rows="3" maxLength="200" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: العدسة غير مصنّعة بهذه الدرجة" />
    <div className="mf"><button className="del" onClick={() => onSave(note)}>تأكيد الإلغاء</button><button className="sec" onClick={onClose}>رجوع</button></div>
  </Modal>);
}

// خانة النقص: الزبون طلب 10 ومتوفر 5 => النقص 5 (يروح لقرار المحل: يطلبه من بغداد أو يلغيه)
function ShortEdit({ o, onSave }) {
  const cur = shortOf(o), [v, setV] = useState(String(cur));
  const n = Math.min(o.qty, Math.max(1, parseInt(v) || 1)), dirty = n !== cur;
  return (<label className="shorted" title="كم عدسة ناقصة من هذا السطر">النقص
    <input type="number" inputMode="numeric" min="1" max={o.qty} value={v} onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && dirty && onSave(n)} />
    <span className="m">من {o.qty}</span>
    {dirty && <button className="sm" onClick={() => onSave(n)}>حفظ</button>}</label>);
}
