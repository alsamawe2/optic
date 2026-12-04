'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Send, Check, List, Bell, BellOff, Out, Trash } from '../icons';
import History from './history';
import Line from '../line';
import GlassesArt from '../lensart';
import { beep } from '@/lib/beep';
import { sb, arErr } from '@/lib/supabase';
import { useShop } from '@/lib/useShop';
import { useBack } from '@/lib/back';
import { TILES, RANGE, steps, fmt, typeOf, tileOfType, colorOfType, valid } from '@/lib/lenses';
const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);
// سطر سلة سليم: نوع معروف + درجات ضمن النطاق + عدد 1..999 (نفس فحص قاعدة البيانات)
const okLine = (o) => { const t = typeOf(o?.type); return !!t && (o.eye === 'R' || o.eye === 'L') && valid(o.sph, RANGE.sph) && valid(o.cyl, RANGE.cyl)
  && (t.hasAdd ? valid(o.add, RANGE.add) : o.add === 0) && Number.isInteger(o.qty) && o.qty >= 1 && o.qty <= 999; };
const PEND = 'pend-v1';   // دفعة قيد الإرسال: تمنع تكرار الطلب إذا انقطع الرد بعد نجاح الحفظ
const eye0 = () => ({ on: true, sph: 0, cyl: 0, add: ADD[0], qty: 1 });
const EYES = [['R', 'يمين'], ['L', 'يسار']];
const num = (v) => <option key={v} value={v}>{fmt(v)}</option>;
const Badge = ({ t }) => t.badge === 'dots' ? <span className="bdg"><i style={{ background: '#2563eb' }} /><i style={{ background: '#16a34a' }} /></span> : <span className="bdg">{t.badge}</span>;
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> c / 4).toString(16));

export default function Orders() {
  const router = useRouter(), shop = useShop();
  const [tab, setTab] = useState('new'), [view, setView] = useState('home'), [cur, setCur] = useState('bifocal'), [color, setColor] = useState('blue');
  const [eyes, setEyes] = useState({ R: eye0(), L: eye0() }), [note, setNote] = useState(''), [gnote, setGnote] = useState('');
  const [cart, setCart] = useState([]), [hist, setHist] = useState([]), [loaded, setLoaded] = useState(false), [err, setErr] = useState('');
  const [mf, setMf] = useState('all'), [sound, setSound] = useState(true), [flash, setFlash] = useState(''), [busy, setBusy] = useState(false), prevAsk = useRef(null);
  const [net, setNet] = useState(true);

  const load = () => sb.from('orders').select('id,batch,type,sph,cyl,add_pw,qty,eye,note,status,admin_note,created_at').order('id', { ascending: false }).limit(300)
    .then(({ data, error }) => { setNet(!error); if (error) return; setHist(data || []); setLoaded(true); });
  useEffect(() => { if (!shop) return; load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [shop]);
  useEffect(() => { try { setSound(localStorage.getItem('snd') !== '0'); const c = JSON.parse(localStorage.getItem('cart-v1') || '[]'); if (Array.isArray(c)) setCart(c.filter(okLine)); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem('cart-v1', JSON.stringify(cart)); } catch {} }, [cart]);

  const cnt = (st) => hist.filter((o) => o.status === st).length, nAsk = cnt('baghdad');
  useEffect(() => {   // تنبيه عند ظهور عدسة تحتاج قرار المحل (طلب بغداد)
    document.title = nAsk ? `(${nAsk}) طلباتي` : 'معرض أنس للبصريات';
    if (!loaded) return;
    if (prevAsk.current !== null && nAsk > prevAsk.current) { setFlash('عدسة تحتاج قرارك: طلب بغداد'); setTimeout(() => setFlash(''), 4000); if (sound) beep(); }
    prevAsk.current = nAsk;
  }, [nAsk, loaded, sound]);
  const toggleSound = () => { const v = !sound; setSound(v); try { localStorage.setItem('snd', v ? '1' : '0'); } catch {} if (v) beep(); };
  const out = async () => { await sb.auth.signOut(); router.replace('/'); };
  const delAcc = async () => {   // حذف الحساب (شرط Google Play)
    if (!confirm('راح ينحذف حساب المحل وكل طلباته نهائياً. متأكد؟')) return;
    const { error } = await sb.rpc('shop_delete_account');
    if (error) return setErr(arErr(error, 'تعذّر حذف الحساب، حاول مرة ثانية'));
    try { localStorage.removeItem('cart-v1'); localStorage.removeItem(PEND); } catch {}
    await sb.auth.signOut(); router.replace('/');
  };
  const goMine = (f) => { setMf(f); setTab('mine'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const go = (v) => { setView(v); window.scrollTo({ top: 0 }); };
  const toast = (m) => { setFlash(m); setTimeout(() => setFlash(''), 2500); };

  const tile = TILES.find((t) => t.key === cur), dbType = tile.variants ? tile.variants.find((v) => v.color === color).key : tile.key, t = typeOf(dbType);
  const setEye = (k, o) => setEyes({ ...eyes, [k]: { ...eyes[k], ...o } });
  const total = cart.reduce((a, o) => a + o.qty, 0);
  const addItem = () => {
    const items = EYES.filter(([k]) => eyes[k].on).map(([k]) => ({ type: dbType, eye: k, sph: eyes[k].sph, cyl: eyes[k].cyl, add: t.hasAdd ? eyes[k].add : 0, qty: eyes[k].qty, note }));
    if (!items.length) return setErr('فعّل عين وحدة على الأقل');
    setErr(''); setCart([...cart, ...items]); setNote(''); toast(`أُضيفت ${items.length === 2 ? 'عدستان' : 'عدسة'} للقائمة`);
    setEyes({ R: { ...eye0(), on: eyes.R.on }, L: { ...eye0(), on: eyes.L.on } });   // تصفير الدرجات والعدد للعدسة الجاية
  };
  const groups = []; cart.forEach((o, i) => { let g = groups.find((x) => x.type === o.type); if (!g) groups.push(g = { type: o.type, rows: [] }); g.rows.push([o, i]); });
  const listText = () => `طلب عدسات من ${shop?.name || ''}\n` + groups.map((g) => `\n${typeOf(g.type).label}:\n` + g.rows.map(([o]) =>
    `  ${o.eye === 'R' ? 'يمين' : 'يسار'} | SPH ${fmt(o.sph)} | CYL ${fmt(o.cyl)}${o.add ? ` | ADD ${fmt(o.add)}` : ''} | ×${o.qty}`).join('\n')).join('\n') + `\n\nالمجموع: ${total} عدسة${gnote ? `\nملاحظة: ${gnote}` : ''}`;
  const copy = async () => { try { await navigator.clipboard.writeText(listText()); toast('تم نسخ القائمة'); } catch { prompt('انسخ القائمة', listText()); } };
  const send = async () => {
    if (!cart.length || busy || !shop) return;
    if (!cart.every(okLine)) return setErr('في سطر غير صحيح بالقائمة، احذفه وأضفه من جديد');
    setBusy(true);
    const sig = JSON.stringify([cart, gnote.trim()]);
    let p = null; try { p = JSON.parse(localStorage.getItem(PEND) || 'null'); } catch {}
    const retry = p?.sig === sig, batch = retry ? p.batch : uuid();   // نفس القائمة بعد فشل سابق = نفس الدفعة
    try { localStorage.setItem(PEND, JSON.stringify({ sig, batch })); } catch {}
    const rows = cart.map((o, i) => ({ batch, shop_id: shop.id, type: o.type, sph: o.sph, cyl: o.cyl, add_pw: o.add, qty: o.qty, eye: o.eye,
      note: ((i === 0 && gnote.trim() ? `ملاحظة الطلب: ${gnote.trim()}` : '') + (i === 0 && gnote.trim() && o.note ? ' | ' : '') + (o.note || '')).slice(0, 400) || null }));
    let error = null;
    const ex = retry ? await sb.from('orders').select('id').eq('batch', batch).limit(1) : { data: [] };
    if (ex.error) error = ex.error;
    else if (!ex.data?.length) ({ error } = await sb.from('orders').insert(rows));   // إذا انحفظت سابقاً لا تُدخل مرة ثانية
    setBusy(false);
    if (error) return setErr(navigator.onLine === false ? 'ماكو إنترنت. القائمة محفوظة، أرسلها لما يرجع الاتصال' : 'تعذّر إرسال الطلب، حاول مرة ثانية');
    try { localStorage.removeItem(PEND); } catch {}
    setCart([]); setGnote(''); setErr(''); setView('home'); load(); toast('تم إرسال الطلب'); goMine('all');
  };
  useBack(tab === 'new' && view !== 'home', () => go('home'));   // زر الرجوع: من شاشة النوع/القائمة إلى الأنواع
  useBack(tab === 'mine', () => setTab('new'));
  const bar = cart.length > 0 && tab === 'new' && view !== 'sum';

  return (<main className={bar ? 'has-bar' : ''} style={{ maxWidth: 820 }}>
    <div className="adm-top"><h1>أهلاً{shop ? `، ${shop.name}` : ''}</h1>
      <div className="icons"><button className="ib" title={sound ? 'كتم الصوت' : 'تشغيل الصوت'} aria-label="الصوت" onClick={toggleSound}>{sound ? <Bell /> : <BellOff />}</button>
        <button className="ib" title="خروج" aria-label="خروج" onClick={out}><Out /></button></div></div>
    <div className="tabs">
      <button className={tab === 'new' ? 'on' : ''} onClick={() => setTab('new')}><Plus /> طلب جديد{cart.length > 0 && <i className="badge soft">{total}</i>}</button>
      <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}><List /> طلباتي{nAsk > 0 && <i className="badge">{nAsk}</i>}</button>
    </div>
    {flash && <div className="toast" style={{ bottom: 'auto', top: 'calc(70px + var(--sat))' }}><Bell /> {flash}</div>}
    {!net && <p className="err errbar" onClick={load}>تعذّر تحميل الطلبات، تأكد من الإنترنت. يعيد المحاولة تلقائياً (اضغط للتحديث)</p>}

    {tab === 'mine' && <>
      <div className="stats">
        <button className="stat" onClick={() => goMine('new')}><b>{cnt('new')}</b><span>قيد المراجعة</span></button>
        <button className="stat" onClick={() => goMine('available')}><b>{cnt('available')}</b><span>متوفر</span></button>
        <button className="stat" onClick={() => goMine('baghdad')}><b className={nAsk ? 'hot' : ''}>{nAsk}</b><span>بانتظار قرارك (بغداد)</span></button>
        <button className="stat" onClick={() => goMine('all')}><b>{cnt('confirmed')}</b><span>مثبّتة من بغداد</span></button>
      </div>
      {err && <p className="err errbar" onClick={() => setErr('')}>{err}</p>}
      <History hist={hist} f={mf} setF={setMf} reload={load} setErr={setErr} />
      <p className="foot"><Link href="/privacy/">سياسة الخصوصية</Link><button className="linkbtn" onClick={delAcc}>حذف الحساب</button></p>
    </>}

    {tab === 'new' && view === 'home' && <>
      <p className="m" style={{ margin: '0 0 6px' }}>اختر نوع العدسة اللي تريده</p>
      <div className="tiles">{TILES.map((x, i) => { const n = cart.filter((o) => tileOfType(o.type).key === x.key).length; return (
        <button key={x.key} className="tile" style={{ '--ac': x.accent, animationDelay: `${i * 60}ms` }} onClick={() => { setCur(x.key); go('type'); }}>
          <Badge t={x} />{n > 0 && <i className="cnt">{n} بالطلب</i>}
          <GlassesArt k={x.key} width={112} /><b>{x.label}</b><span className="en">{x.en}</span></button>); })}</div>
    </>}

    {tab === 'new' && view === 'type' && <>
      <button className="back" onClick={() => go('home')}>← كل الأنواع</button>
      <div className="card hero2" style={{ borderTop: `4px solid ${tile.accent}` }}>
        <GlassesArt k={tile.key} c={tile.variants ? color : undefined} width={120} />
        <div><h2 style={{ margin: 0 }}>{tile.label}</h2><div className="m" dir="ltr" style={{ textAlign: 'start' }}>{tile.en}</div><div style={{ marginTop: 4 }}>{tile.desc}</div></div></div>
      <div className="swit">{TILES.map((x) => { const n = cart.filter((o) => tileOfType(o.type).key === x.key).length; return (
        <button key={x.key} className={x.key === cur ? 'on' : ''} onClick={() => setCur(x.key)}>{x.label}{n > 0 && <i className="badge">{n}</i>}</button>); })}</div>
      {tile.variants && <div className="card"><label>اللون</label><div className="seg big">{tile.variants.map((v) => <button key={v.color} className={color === v.color ? 'on ' + v.color : ''} onClick={() => setColor(v.color)}>{v.label}</button>)}</div></div>}
      <div className="card rx"><table className="rxt"><thead><tr><th>العين</th><th>SPH</th><th>CYL</th>{t.hasAdd && <th>ADD</th>}<th>العدد</th></tr></thead>
        <tbody>{EYES.map(([k, label]) => { const e = eyes[k]; return (
          <tr key={k} className={'eye-' + k + (e.on ? '' : ' off')}>
            <td><label className="eyel"><input type="checkbox" checked={e.on} onChange={(x) => setEye(k, { on: x.target.checked })} />{label}</label></td>
            <td><select disabled={!e.on} value={e.sph} onChange={(x) => setEye(k, { sph: +x.target.value })}>{SPH.map(num)}</select></td>
            <td><select disabled={!e.on} value={e.cyl} onChange={(x) => setEye(k, { cyl: +x.target.value })}>{CYL.map(num)}</select></td>
            {t.hasAdd && <td><select disabled={!e.on} value={e.add} onChange={(x) => setEye(k, { add: +x.target.value })}>{ADD.map(num)}</select></td>}
            <td><input type="number" min="1" max="999" disabled={!e.on} value={e.qty} onChange={(x) => setEye(k, { qty: Math.min(999, Math.max(1, parseInt(x.target.value) || 1)) })} /></td>
          </tr>); })}</tbody></table></div>
      <div className="card"><input maxLength="120" placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} /><br /><br /><button onClick={addItem}><Plus /> أضف للطلب</button>
        {err && <p className="err">{err}</p>}</div>
      {cart.some((o) => tileOfType(o.type).key === cur) && <div className="card"><b>أضفت من {tile.label}</b><ul className="rows">
        {cart.map((o, i) => tileOfType(o.type).key === cur && <li key={i} className="item s-new"><Line o={{ ...o, add_pw: o.add }} />
          <div className="side"><button className="ib sm-ib danger" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></div></li>)}</ul></div>}
    </>}

    {tab === 'new' && view === 'sum' && <>
      <button className="back" onClick={() => go('home')}>← إضافة نوع آخر</button>
      <div className="card sumh"><div><h2 style={{ margin: 0 }}>قائمة الطلب</h2><div className="m">{shop?.name} · {new Date().toLocaleDateString('ar-IQ')}</div></div>
        <div className="tot"><b>{total}</b><span>عدسة</span></div></div>
      {!groups.length && <div className="card"><p className="m">القائمة فاضية. ارجع واختر نوع عدسة.</p></div>}
      {groups.map((g) => { const ty = typeOf(g.type), tl = tileOfType(g.type); return (
        <div className="card grp" key={g.type} style={{ borderTop: `4px solid ${tl.accent}` }}>
          <div className="grp-h"><GlassesArt k={tl.key} c={colorOfType(g.type)} width={56} /><b>{ty.label}</b><span className="chip s-new">{g.rows.reduce((a, [o]) => a + o.qty, 0)} عدسة</span></div>
          <table className="sumt"><thead><tr><th>العين</th><th>SPH</th><th>CYL</th>{ty.hasAdd && <th>ADD</th>}<th>العدد</th><th /></tr></thead>
            <tbody>{g.rows.map(([o, i]) => <tr key={i}><td><span className={'eyeb ' + (o.eye === 'R' ? 'r' : 'l')}>{o.eye === 'R' ? 'يمين' : 'يسار'}</span></td>
              <td dir="ltr">{fmt(o.sph)}</td><td dir="ltr">{fmt(o.cyl)}</td>{ty.hasAdd && <td dir="ltr">{fmt(o.add)}</td>}<td><b>{o.qty}</b></td>
              <td><button className="ib sm-ib danger" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></td></tr>)}</tbody></table>
        </div>); })}
      {cart.length > 0 && <div className="card"><label>ملاحظة على الطلب كله</label><input maxLength="120" placeholder="مثال: مستعجل" value={gnote} onChange={(e) => setGnote(e.target.value)} />
        {err && <p className="err">{err}</p>}
        <div className="mf"><button className="sendbtn" onClick={send} disabled={busy}><Send /> إرسال الطلب</button><button className="sec" onClick={copy}>نسخ القائمة</button></div>
        <p className="m" style={{ margin: '8px 0 0' }}>بعد الإرسال تصل القائمة للإدارة وتتابع حالتها من «طلباتي».</p></div>}
    </>}

    {bar && <div className="cartbar"><div><b>{total} عدسة</b><span className="m"> · {cart.length} سطر · {groups.length} أنواع</span></div><button onClick={() => go('sum')}>عرض القائمة ←</button></div>}
  </main>);
}
