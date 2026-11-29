'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/client';
import Nav from '../nav';
import { TYPES, RANGE, steps, fmt, typeOf } from '@/lib/lenses';
const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);
const k = (s, c) => s.toFixed(2) + '|' + c.toFixed(2);
export default function Stock() {
  const [shop, setShop] = useState(null), [type, setType] = useState(TYPES[0].key), [add, setAdd] = useState(ADD[0]);
  const [map, setMap] = useState({}), [err, setErr] = useState('');
  const t = typeOf(type), a = t.hasAdd ? add : 0;
  useEffect(() => { api('/api/me').then(setShop).catch(() => {}); }, []);
  useEffect(() => {
    setMap({});
    api('/api/stock?type=' + type).then((rows) => {
      const m = {}; rows.filter((r) => r.add === a).forEach((r) => (m[k(r.sph, r.cyl)] = r.qty)); setMap(m);
    }).catch(() => {});
  }, [type, a]);
  const save = async (s, c, v) => {
    const qty = Math.max(0, parseInt(v || '0', 10) || 0);
    if ((map[k(s, c)] || 0) === qty) return;
    try { await api('/api/stock', { type, sph: s, cyl: c, add: a, qty }); setMap((m) => { const n = { ...m }; qty ? (n[k(s, c)] = qty) : delete n[k(s, c)]; return n; }); setErr(''); }
    catch (x) { setErr(x.message); }
  };
  const total = useMemo(() => Object.values(map).reduce((x, y) => x + y, 0), [map]);
  return (<main><h1>مخزون {shop?.name}</h1>
    <div className="chips">{TYPES.map((x) => <button key={x.key} className={x.key === type ? 'on' : ''} onClick={() => setType(x.key)}>{x.label}</button>)}</div>
    {t.hasAdd && <div className="card"><label>ADD</label><select value={add} onChange={(e) => setAdd(+e.target.value)}>{ADD.map((v) => <option key={v} value={v}>{fmt(v)}</option>)}</select></div>}
    <p className="m">الصفوف: SPH — الأعمدة: CYL — اكتب الكمية بالخانة (الخضراء = متوفر). المجموع: <b>{total}</b></p>
    {err && <p className="err">{err}</p>}
    <div className="gw"><table className="g"><thead><tr><th>SPH \ CYL</th>{CYL.map((c) => <th key={c}>{fmt(c)}</th>)}</tr></thead>
      <tbody>{SPH.map((s) => <tr key={s}><td>{fmt(s)}</td>{CYL.map((c) => {
        const v = map[k(s, c)];
        return <td key={c}><input type="number" inputMode="numeric" min="0" className={v ? 'has' : ''} key={type + a + k(s, c) + (v || 0)} defaultValue={v || ''}
          onBlur={(e) => save(s, c, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} /></td>;
      })}</tr>)}</tbody></table></div>
    <Nav /></main>);
}
