'use client';
import { useEffect, useState } from 'react';
import { Eye, Plus, Trash, Send, Check } from '../icons';
import Nav from '../nav';
import { sb, SUPPLIER } from '@/lib/supabase';
import { useShop } from '@/lib/useShop';
import { TYPES, RANGE, steps, fmt, typeOf } from '@/lib/lenses';
const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);
const eye0 = () => ({ on: true, sph: 0, cyl: 0, add: ADD[0], qty: 1 });
const EYES = [['R', 'يمين'], ['L', 'يسار']];
const num = (v) => <option key={v} value={v}>{fmt(v)}</option>;
export default function Orders() {
  const shop = useShop(), [type, setType] = useState(TYPES[0].key), [eyes, setEyes] = useState({ R: eye0(), L: eye0() });
  const [note, setNote] = useState(''), [cart, setCart] = useState([]), [hist, setHist] = useState([]), [err, setErr] = useState(''), [ok, setOk] = useState(false);
  const load = () => sb.from('orders').select('id,type,sph,cyl,add_pw,qty,eye,created_at').order('id', { ascending: false }).limit(200).then(({ data }) => setHist(data || []));
  useEffect(() => { if (shop) load(); }, [shop]);
  const t = typeOf(type), setEye = (k, o) => setEyes({ ...eyes, [k]: { ...eyes[k], ...o } });
  const addItem = () => {
    const items = EYES.filter(([k]) => eyes[k].on).map(([k]) => ({ type, eye: k, sph: eyes[k].sph, cyl: eyes[k].cyl, add: t.hasAdd ? eyes[k].add : 0, qty: eyes[k].qty, note }));
    if (!items.length) return setErr('فعّل عين وحدة على الأقل');
    setErr(''); setCart([...cart, ...items]); setNote('');
  };
  const send = async () => {
    const rows = cart.map((o) => ({ shop_id: shop.id, type: o.type, sph: o.sph, cyl: o.cyl, add_pw: o.add, qty: o.qty, eye: o.eye, note: o.note.slice(0, 200) || null }));
    const { error } = await sb.from('orders').insert(rows);
    if (error) return setErr(error.message);
    const lines = cart.map((o, i) => { const ty = typeOf(o.type);
      return `${i + 1}) ${ty.label} | ${o.eye === 'R' ? 'يمين R' : 'يسار L'} | SPH ${fmt(o.sph)} | CYL ${fmt(o.cyl)}${ty.hasAdd ? ` | ADD ${fmt(o.add)}` : ''} | العدد ${o.qty}${o.note ? ` | ${o.note}` : ''}`; });
    const text = `طلب عدسات من ${shop.name} (${shop.whatsapp})\n` + lines.join('\n');
    window.open(`https://wa.me/${SUPPLIER}?text=${encodeURIComponent(text)}`, '_blank');
    setCart([]); setErr(''); load(); setOk(true); setTimeout(() => setOk(false), 3000);
  };
  return (<main><h1>طلب عدسات</h1>
    <div className="card"><label>نوع العدسة</label><select value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></div>
    <div className="card rx"><table className="rxt"><thead><tr><th>العين</th><th>SPH</th><th>CYL</th>{t.hasAdd && <th>ADD</th>}<th>العدد</th></tr></thead>
      <tbody>{EYES.map(([k, label]) => { const e = eyes[k]; return (
        <tr key={k} className={'eye-' + k + (e.on ? '' : ' off')}>
          <td><label className="eyel"><input type="checkbox" checked={e.on} onChange={(x) => setEye(k, { on: x.target.checked })} /><Eye className={k === 'R' ? 'ic r' : 'ic l'} />{label}</label></td>
          <td><select disabled={!e.on} value={e.sph} onChange={(x) => setEye(k, { sph: +x.target.value })}>{SPH.map(num)}</select></td>
          <td><select disabled={!e.on} value={e.cyl} onChange={(x) => setEye(k, { cyl: +x.target.value })}>{CYL.map(num)}</select></td>
          {t.hasAdd && <td><select disabled={!e.on} value={e.add} onChange={(x) => setEye(k, { add: +x.target.value })}>{ADD.map(num)}</select></td>}
          <td><input type="number" min="1" disabled={!e.on} value={e.qty} onChange={(x) => setEye(k, { qty: Math.max(1, parseInt(x.target.value) || 1) })} /></td>
        </tr>); })}</tbody></table></div>
    <div className="card"><input placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} /><br /><br /><button onClick={addItem}><Plus /> أضف للطلب</button>
      {err && !cart.length && <p className="err">{err}</p>}</div>
    {cart.length > 0 && <div className="card"><h2>الطلب الحالي</h2><table className="l"><tbody>{cart.map((o, i) => <tr key={i}>
      <td>{typeOf(o.type).label}</td><td>{o.eye === 'R' ? 'يمين' : 'يسار'}</td><td dir="ltr">{fmt(o.sph)} / {fmt(o.cyl)}{typeOf(o.type).hasAdd && ` / ADD ${fmt(o.add)}`}</td><td>×{o.qty}</td>
      <td><button className="del" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></td></tr>)}</tbody></table>
      {err && <p className="err">{err}</p>}<br /><button onClick={send}><Send /> إرسال عبر واتساب</button></div>}
    <h2>آخر الطلبات</h2><div className="card"><table className="l"><tbody>{hist.map((o) => <tr key={o.id}>
      <td>{typeOf(o.type)?.label}</td><td>{o.eye === 'R' ? 'يمين' : o.eye === 'L' ? 'يسار' : ''}</td><td dir="ltr">{fmt(+o.sph)} / {fmt(+o.cyl)}{+o.add_pw ? ` / ADD ${fmt(+o.add_pw)}` : ''}</td><td>×{o.qty}</td>
      <td className="m">{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td></tr>)}</tbody></table>{!hist.length && <p className="m">لا توجد طلبات</p>}</div>
    {ok && <div className="toast"><Check /> تم حفظ الطلب وفتح واتساب</div>}<Nav /></main>);
}
