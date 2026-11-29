'use client';
import { useEffect, useState } from 'react';
import Nav from '../nav';
import { sb, SUPPLIER } from '@/lib/supabase';
import { useShop } from '@/lib/useShop';
import { TYPES, RANGE, steps, fmt, typeOf } from '@/lib/lenses';
const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);
const blank = { type: TYPES[0].key, sph: 0, cyl: 0, add: ADD[0], qty: 1, eye: '', note: '' };
export default function Orders() {
  const shop = useShop(), [f, setF] = useState(blank), [cart, setCart] = useState([]), [hist, setHist] = useState([]), [err, setErr] = useState('');
  const load = () => sb.from('orders').select('id,type,sph,cyl,add_pw,qty,created_at').order('id', { ascending: false }).limit(200).then(({ data }) => setHist(data || []));
  useEffect(() => { if (shop) load(); }, [shop]);
  const t = typeOf(f.type), set = (o) => setF({ ...f, ...o });
  const addItem = () => { setCart([...cart, { ...f, add: t.hasAdd ? f.add : 0 }]); setF({ ...f, qty: 1, note: '' }); };
  const send = async () => {
    const rows = cart.map((o) => ({ shop_id: shop.id, type: o.type, sph: o.sph, cyl: o.cyl, add_pw: o.add, qty: o.qty, eye: o.eye || null, note: o.note.slice(0, 200) || null }));
    const { error } = await sb.from('orders').insert(rows);
    if (error) return setErr(error.message);
    const lines = cart.map((o, i) => { const ty = typeOf(o.type);
      return `${i + 1}) ${ty.label} | SPH ${fmt(o.sph)} | CYL ${fmt(o.cyl)}${ty.hasAdd ? ` | ADD ${fmt(o.add)}` : ''}${o.eye ? ` | ${o.eye === 'R' ? 'يمين' : 'يسار'}` : ''} | العدد ${o.qty}${o.note ? ` | ${o.note}` : ''}`; });
    const text = `طلب عدسات من ${shop.name} (${shop.whatsapp})\n` + lines.join('\n');
    window.open(`https://wa.me/${SUPPLIER}?text=${encodeURIComponent(text)}`, '_blank');
    setCart([]); setErr(''); load();
  };
  const num = (v) => <option key={v} value={v}>{fmt(v)}</option>;
  return (<main><h1>طلب عدسات</h1>
    <div className="card"><div className="row">
      <div><label>النوع</label><select value={f.type} onChange={(e) => set({ type: e.target.value })}>{TYPES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></div>
      <div><label>SPH</label><select value={f.sph} onChange={(e) => set({ sph: +e.target.value })}>{SPH.map(num)}</select></div>
      <div><label>CYL</label><select value={f.cyl} onChange={(e) => set({ cyl: +e.target.value })}>{CYL.map(num)}</select></div>
      {t.hasAdd && <div><label>ADD</label><select value={f.add} onChange={(e) => set({ add: +e.target.value })}>{ADD.map(num)}</select></div>}
      <div><label>العين</label><select value={f.eye} onChange={(e) => set({ eye: e.target.value })}><option value="">—</option><option value="R">يمين</option><option value="L">يسار</option></select></div>
      <div><label>العدد</label><input type="number" min="1" value={f.qty} onChange={(e) => set({ qty: Math.max(1, parseInt(e.target.value) || 1) })} /></div>
    </div><br /><input placeholder="ملاحظة (اختياري)" value={f.note} onChange={(e) => set({ note: e.target.value })} /><br /><br />
    <button onClick={addItem}>+ أضف للطلب</button></div>
    {cart.length > 0 && <div className="card"><h2>الطلب الحالي</h2><table className="l"><tbody>{cart.map((o, i) => <tr key={i}>
      <td>{typeOf(o.type).label}</td><td dir="ltr">{fmt(o.sph)} / {fmt(o.cyl)}{typeOf(o.type).hasAdd && ` / ADD ${fmt(o.add)}`}</td><td>×{o.qty}</td>
      <td><button className="del" onClick={() => setCart(cart.filter((_, j) => j !== i))}>حذف</button></td></tr>)}</tbody></table>
      {err && <p className="err">{err}</p>}<br /><button onClick={send}>إرسال عبر واتساب</button></div>}
    <h2>آخر الطلبات</h2><div className="card"><table className="l"><tbody>{hist.map((o) => <tr key={o.id}>
      <td>{typeOf(o.type)?.label}</td><td dir="ltr">{fmt(+o.sph)} / {fmt(+o.cyl)}{+o.add_pw ? ` / ADD ${fmt(+o.add_pw)}` : ''}</td><td>×{o.qty}</td>
      <td className="m">{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td></tr>)}</tbody></table>{!hist.length && <p className="m">لا توجد طلبات</p>}</div>
    <Nav /></main>);
}
