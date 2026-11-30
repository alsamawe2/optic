'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, Plus, Trash, Send, Check, List, Bell, BellOff, Out } from '../icons';
import History from './history';
import Line from '../line';
import { beep } from '@/lib/beep';
import { sb } from '@/lib/supabase';
import { useShop } from '@/lib/useShop';
import { TYPES, RANGE, steps, fmt, typeOf } from '@/lib/lenses';
const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);
const eye0 = () => ({ on: true, sph: 0, cyl: 0, add: ADD[0], qty: 1 });
const EYES = [['R', 'يمين'], ['L', 'يسار']];
const num = (v) => <option key={v} value={v}>{fmt(v)}</option>;
export default function Orders() {
  const router = useRouter(), shop = useShop(), [tab, setTab] = useState('new'), [mf, setMf] = useState('all'), [sound, setSound] = useState(true), [flash, setFlash] = useState(''), prevAsk = useRef(null), [type, setType] = useState(TYPES[0].key), [eyes, setEyes] = useState({ R: eye0(), L: eye0() });
  const [note, setNote] = useState(''), [cart, setCart] = useState([]), [hist, setHist] = useState([]), [err, setErr] = useState(''), [ok, setOk] = useState(false), [loaded, setLoaded] = useState(false);
  const load = () => sb.from('orders').select('id,batch,type,sph,cyl,add_pw,qty,eye,note,status,admin_note,created_at').order('id', { ascending: false }).limit(300).then(({ data }) => { setHist(data || []); setLoaded(true); });
  useEffect(() => { if (!shop) return; load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [shop]);
  const cnt = (st) => hist.filter((o) => o.status === st).length, nAsk = cnt('baghdad');
  useEffect(() => { try { setSound(localStorage.getItem('snd') !== '0'); } catch {} }, []);
  useEffect(() => {   // تنبيه عند ظهور عدسة تحتاج قرار المحل (طلب بغداد)
    document.title = nAsk ? `(${nAsk}) طلباتي` : 'معرض أنس للبصريات';
    if (!loaded) return;   // أول تحميل: لا تنبيه للموجود أصلاً
    if (prevAsk.current !== null && nAsk > prevAsk.current) { setFlash('عدسة تحتاج قرارك: طلب بغداد'); setTimeout(() => setFlash(''), 4000); if (sound) beep(); }
    prevAsk.current = nAsk;
  }, [nAsk, loaded, sound]);
  const toggleSound = () => { const v = !sound; setSound(v); try { localStorage.setItem('snd', v ? '1' : '0'); } catch {} if (v) beep(); };
  const out = async () => { await sb.auth.signOut(); router.replace('/'); };
  const goMine = (f) => { setMf(f); setTab('mine'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const t = typeOf(type), setEye = (k, o) => setEyes({ ...eyes, [k]: { ...eyes[k], ...o } });
  const addItem = () => {
    const items = EYES.filter(([k]) => eyes[k].on).map(([k]) => ({ type, eye: k, sph: eyes[k].sph, cyl: eyes[k].cyl, add: t.hasAdd ? eyes[k].add : 0, qty: eyes[k].qty, note }));
    if (!items.length) return setErr('فعّل عين وحدة على الأقل');
    setErr(''); setCart([...cart, ...items]); setNote('');
    setEyes({ R: { ...eye0(), on: eyes.R.on }, L: { ...eye0(), on: eyes.L.on } });   // تصفير الدرجات والعدد للعدسة الجاية
  };
  const send = async () => {
    const batch = crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> c / 4).toString(16));
    const rows = cart.map((o) => ({ batch, shop_id: shop.id, type: o.type, sph: o.sph, cyl: o.cyl, add_pw: o.add, qty: o.qty, eye: o.eye, note: o.note.slice(0, 200) || null }));
    const { error } = await sb.from('orders').insert(rows);
    if (error) return setErr(error.message);
    setCart([]); setErr(''); setEyes({ R: eye0(), L: eye0() }); setType(TYPES[0].key); setNote(''); load(); setOk(true); setTimeout(() => setOk(false), 3000);
  };
  return (<main style={{ maxWidth: 820 }}>
    <div className="adm-top"><h1>أهلاً{shop ? `، ${shop.name}` : ''}</h1>
      <div className="icons"><button className="ib" title={sound ? 'كتم الصوت' : 'تشغيل الصوت'} aria-label="الصوت" onClick={toggleSound}>{sound ? <Bell /> : <BellOff />}</button>
        <button className="ib" title="خروج" aria-label="خروج" onClick={out}><Out /></button></div></div>
    <div className="stats">
      <button className="stat" onClick={() => goMine('new')}><b>{cnt('new')}</b><span>قيد المراجعة</span></button>
      <button className="stat" onClick={() => goMine('available')}><b>{cnt('available')}</b><span>متوفر</span></button>
      <button className="stat" onClick={() => goMine('baghdad')}><b className={nAsk ? 'hot' : ''}>{nAsk}</b><span>بانتظار قرارك (بغداد)</span></button>
      <button className="stat" onClick={() => goMine('all')}><b>{cnt('confirmed')}</b><span>مثبّتة من بغداد</span></button>
    </div>
    <div className="tabs">
      <button className={tab === 'new' ? 'on' : ''} onClick={() => setTab('new')}><Plus /> طلب جديد</button>
      <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}><List /> طلباتي{nAsk > 0 && <i className="badge">{nAsk}</i>}</button>
    </div>
    {flash && <div className="toast" style={{ bottom: 'auto', top: 70 }}><Bell /> {flash}</div>}
    {err && tab === 'mine' && <p className="err errbar" onClick={() => setErr('')}>{err}</p>}
    {tab === 'mine' && <History hist={hist} f={mf} setF={setMf} reload={load} setErr={setErr} />}
    {tab === 'new' && <>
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
    {cart.length > 0 && <div className="card"><h2>الطلب الحالي</h2><ul className="rows">{cart.map((o, i) => <li key={i} className="item s-new"><Line o={{ ...o, add_pw: o.add }} />
      <div className="side"><button className="del sm" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></div></li>)}</ul>
      {err && <p className="err">{err}</p>}<br /><button onClick={send}><Send /> إرسال الطلب</button></div>}
    </>}
    {ok && <div className="toast"><Check /> تم إرسال الطلب</div>}</main>);
}
