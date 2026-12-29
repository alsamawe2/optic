'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Send, Check, List, Bell, BellX, Out, Trash, Truck, Gear } from '../icons';
import { deliveryLabel } from '@/lib/delivery';
import { NoticeList, PushPrompt } from '../notices';
import Settings from '../settings';
import PassCard from './passcard';
import QtyEdit from './qtyedit';
import Confirm from '../confirm';
import { startPoll } from '@/lib/poll';
import { registerPush, unregisterPush, sysNotify, askWebNotify, getSeen, setSeen, alertsOn, setAlerts, savePushShop } from '@/lib/push';
import History from './history';
import Line, { TypeGroups } from '../line';
import GlassesArt from '../lensart';
import { beep } from '@/lib/beep';
import { sb, signOut, arErr, BASE } from '@/lib/supabase';
import { useShop } from '@/lib/useShop';
import { useBack } from '@/lib/back';
import { TILES, SECTIONS, COLORS, byType, kindOf, countText, RANGE, SPH, CYL, ADD, fmt, rxText, typeOf, tileOfType, valid, qtyErr, qtyVal, normDigits } from '@/lib/lenses';
// سطر سلة سليم: نوع معروف + درجات ضمن النطاق + عدد 1..999 (نفس فحص قاعدة البيانات)
const okLine = (o) => { const t = typeOf(o?.type); return !!t && (o.eye == null || o.eye === 'R' || o.eye === 'L') && valid(o.sph, RANGE.sph) && valid(o.cyl, RANGE.cyl)
  && (t.hasAdd ? valid(o.add, RANGE.add) : o.add === 0) && (t.hasAxis && o.cyl !== 0 ? valid(o.axis, RANGE.axis) : o.axis == null)
  && (!o.color || (t.kind === 'contact' && typeof o.color === 'string' && o.color.length <= 40)) && (!t.kind || o.cyl === 0) && (t.kind !== 'item' || o.sph === 0) && Number.isInteger(o.qty) && o.qty >= 1 && o.qty <= 999; };
const NEW_TYPES = /^(cl_|ac_|blue_rise|photo_brown|white_glass|polycarbonate)/;   // قاعدة قديمة ترفضها
const PEND = 'pend-v1';   // دفعة قيد الإرسال: تمنع تكرار الطلب إذا انقطع الرد بعد نجاح الحفظ
const rx0 = () => ({ sph: 0, cyl: 0, axis: '', add: ADD[0], qty: '1' });   // qty نص: يسمح بالمسح والكتابة بحرية
const num = (v) => <option key={v} value={v}>{fmt(v)}</option>;
const Badge = ({ t }) => t.badge === 'dots' ? <span className="bdg"><i style={{ background: '#2563eb' }} /><i style={{ background: '#16a34a' }} /></span> : <span className="bdg">{t.badge}</span>;
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> c / 4).toString(16));

export default function Orders() {
  const router = useRouter(), [shop, off] = useShop();
  const [tab, setTab] = useState('new'), [view, setView] = useState('home'), [cur, setCur] = useState('multi'), [color, setColor] = useState('green');
  const [rx, setRx] = useState(rx0()), [note, setNote] = useState(''), [clr, setClr] = useState(''), [gnote, setGnote] = useState('');
  const qtyRef = useRef(null), [delivery, setDelivery] = useState(''), [askOut, setAskOut] = useState(false);
  const [cart, setCart] = useState([]), [hist, setHist] = useState([]), [loaded, setLoaded] = useState(false), [err, setErr] = useState('');
  const [mf, setMf] = useState('all'), [sound, setSound] = useState(true), [flash, setFlash] = useState(''), [busy, setBusy] = useState(false), prevAsk = useRef(null);
  const [net, setNet] = useState(true), [notices, setNotices] = useState(null), [seen, setSeenS] = useState(0), prevNote = useRef(null);
  const ft = useRef(0), toast = (m, ms = 2500) => { clearTimeout(ft.current); setFlash(m); ft.current = setTimeout(() => setFlash(''), ms); };   // رسالة وحدة بوقتها

  // تقليل الاستهلاك: كل 20 ثانية سؤال صغير (shop_ping = بصمة الطلبات|الإشعارات)، والتحميل فقط للي تغيّر
  const sig = useRef(null);
  const load = async () => {   // تحميل كامل (أول مرة وبعد أي إجراء)
    const { data } = await sb.rpc('shop_ping'); sig.current = typeof data === 'string' ? data.split('|') : null;   // البصمة قبل البيانات حتى ما يفوتنا تغيير
    loadNotices(); return loadOrders();
  };
  const sync = async () => {
    const { data, error } = await sb.rpc('shop_ping');
    if (error) { if (error.code === 'PGRST202') return load(); throw error; }   // SQL قديم: تحميل كامل. انقطاع/مهلة: الاستطلاع يتراجع تدريجياً
    if (typeof data !== 'string') return load();
    const c = data.split('|'), p = sig.current; sig.current = c;
    setNet((v) => (v === false ? true : v));
    if (!p || c[0] !== p[0]) loadOrders();
    if (!p || c[1] !== p[1]) loadNotices();
  };
  const loadNotices = () => sb.from('notices').select('id,target,title,body,created_at').order('id', { ascending: false }).limit(50)
    .then(({ data, error }) => { if (!error) setNotices(data || []); });   // خطأ = جدول الإشعارات غير موجود بعد
  const COLS = 'id,batch,type,sph,cyl,axis,add_pw,qty,short_qty,eye,note,status,admin_note,created_at';
  const PAGE = 300, pages = useRef(1), turn = useRef(0), [more, setMore] = useState(false), [older, setOlder] = useState(false);
  const fetchOrders = async (mod) => {   // SQL قديم بدون أعمدة جديدة (delivery / edited_at): نجرّب بأعمدة أقل
    let r; for (const extra of [',delivery,edited_at,color', ',delivery,edited_at', ',delivery', '']) { r = await mod(sb.from('orders').select(COLS + extra).order('id', { ascending: false })); if (r.error?.code !== '42703') break; } return r;
  };
  const loadOrders = async () => {   // آخر 300 سطر (أو أكثر بعد «عرض طلبات أقدم») + أي طلب أقدم بيه عدسة بغداد تنتظر قرار المحل
    const my = ++turn.current; let rows = [], full = false, error = null;
    for (let i = 0; i < pages.current; i++) {
      const last = rows.at(-1)?.id, r = await fetchOrders((q) => (last ? q.lt('id', last) : q).limit(PAGE));
      if (r.error) { error = r.error; break; }
      rows = rows.concat(r.data || []); full = r.data?.length === PAGE; if (!full) break;
    }
    if (!error && full) {
      const tail = rows.at(-1).batch; if (rows.some((o) => o.batch !== tail)) rows = rows.filter((o) => o.batch !== tail);   // آخر طلب ممكن مقصوص: يجي كامل مع الأقدم
      const p = await sb.from('orders').select('batch').eq('status', 'baghdad').lt('id', rows.at(-1).id).limit(200), have = new Set(rows.map((o) => o.batch));
      const need = [...new Set((p.data || []).map((o) => o.batch))].filter((b) => !have.has(b)).slice(0, 40);
      if (need.length) { const r = await fetchOrders((q) => q.in('batch', need)); if (!r.error) rows = rows.concat(r.data || []); }
    }
    if (my !== turn.current) return;   // وصل تحميل أحدث منه
    setNet(!error || (error.code ? error.message : false)); if (error) return;
    setHist(rows); setMore(full); setLoaded(true);
  };
  const loadOlder = async () => { setOlder(true); pages.current++; await loadOrders(); setOlder(false); };
  const again = (g) => {   // تكرار طلب سابق: عدساته (عدا الملغاة) تنضاف للقائمة، ويراجعها المحل قبل الإرسال
    const ls = g.filter((o) => o.status !== 'cancelled').map((o) => ({ type: o.type, sph: +o.sph, cyl: +o.cyl, axis: o.axis ?? null, add: +o.add_pw || 0, qty: o.qty, eye: o.eye ?? null, note: '', ...(o.color && { color: o.color }) })).filter(okLine);
    if (!ls.length) return toast('ما أكو عدسات تنعاد بهذا الطلب');
    setCart((c) => [...c, ...ls]); setTab('new'); go('sum'); toast('انضافت العدسات للقائمة، راجعها وأرسل');
  };
  useEffect(() => {
    if (!shop) return; load();
    return startPoll(sync, 20000);   // ما يتراكم، تأخير عشوائي، وتراجع عند الفشل، ويتحقق فوراً لما ترجع للتطبيق
  }, [shop]); // eslint-disable-line
  useEffect(() => {   // تسجيل الجهاز لإشعارات Firebase + فتح التبويب المناسب عند الضغط على الإشعار
    if (!shop) return;
    setSeenS(getSeen('shop-' + shop.id));
    if (alertsOn()) registerPush(savePushShop);   // الإشعارات ملغاة = ما يسجل الجهاز
    const r = () => sync(), o = (e) => setTab(e.detail?.open === 'notices' ? 'notices' : 'mine');
    const q = new URLSearchParams(location.search).get('open');   // انفتح التطبيق من إشعار ويب
    if (q) { setTab(q === 'notices' ? 'notices' : 'mine'); history.replaceState(history.state, '', location.pathname); }
    window.addEventListener('push-received', r); window.addEventListener('push-open', o);
    return () => { window.removeEventListener('push-received', r); window.removeEventListener('push-open', o); };
  }, [shop]); // eslint-disable-line
  useEffect(() => { try { setSound(alertsOn()); const c = JSON.parse(localStorage.getItem('cart-v1') || '[]'); if (Array.isArray(c)) setCart(c.filter(okLine)); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem('cart-v1', JSON.stringify(cart)); } catch {} }, [cart]);

  const cnt = (st) => hist.filter((o) => o.status === st).length, nAsk = cnt('baghdad');
  useEffect(() => {   // تنبيه عند ظهور عدسة تحتاج قرار المحل (طلب بغداد)
    document.title = nAsk ? `(${nAsk}) طلباتي` : 'أنس للبصريات';
    if (!loaded) return;
    if (notices === null && prevAsk.current !== null && nAsk > prevAsk.current) { toast('عدسة تحتاج قرارك: طلب بغداد', 4000); if (sound) beep(); }
    prevAsk.current = nAsk;
  }, [nAsk, loaded, sound, notices]);
  const maxId = notices?.[0]?.id || 0, unread = (notices || []).filter((n) => n.id > seen).length;
  useEffect(() => {   // إشعار جديد (مراجعة طلب، بغداد، تبليغ عام)
    if (notices === null) return;
    if (prevNote.current !== null && maxId > prevNote.current) { const n = notices[0]; toast(n.title, 4000); if (sound) { beep(); sysNotify(n.title, n.body); } }
    prevNote.current = maxId;
  }, [maxId]); // eslint-disable-line
  useEffect(() => { if (tab === 'notices' && shop && maxId > seen) { setSeen('shop-' + shop.id, maxId); setSeenS(maxId); } }, [tab, maxId, seen, shop]);
  // إلغاء الإشعارات: لا صوت ولا إشعار بالموبايل (توكن الجهاز ينشال). التشغيل يرجعها
  const toggleSound = () => { const v = !sound; setSound(v); setAlerts(v); if (v) { registerPush(savePushShop, true); beep(); } else unregisterPush(); };
  const out = async () => { await unregisterPush(); await signOut(); router.replace('/'); };
  const goMine = (f) => { setMf(f); setTab('mine'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const go = (v) => { setView(v); window.scrollTo({ top: 0 }); };

  const tile = TILES.find((t) => t.key === cur), dbType = tile.variants ? tile.variants.find((v) => v.color === color).key : tile.key, t = typeOf(dbType);
  const setR = (o) => setRx({ ...rx, ...o });
  const needAxis = !!t.hasAxis && rx.cyl !== 0;
  const total = cart.reduce((a, o) => a + o.qty, 0);
  const addItem = () => {
    const qe = qtyErr(rx.qty);
    if (qe) { setErr(qe); qtyRef.current?.focus(); return; }
    const axis = needAxis ? Number(rx.axis) : null;
    if (needAxis && (rx.axis === '' || !valid(axis, RANGE.axis))) return setErr('اكتب المحور (AXIS) من 0 إلى 180');
    if (t.kind === 'contact' && !clr && !note.trim()) return setErr('اختر اللون، أو اكتبه بالملاحظة إذا مو موجود');
    const item = { ...(t.kind === 'contact' && clr && { color: clr }), type: dbType, sph: t.kind === 'item' ? 0 : rx.sph, cyl: t.kind ? 0 : rx.cyl, axis, add: t.hasAdd ? rx.add : 0, qty: qtyVal(rx.qty), note };
    setErr(''); setCart([...cart, item]); setNote(''); setClr(''); toast(['item', 'ready'].includes(t.kind) ? 'أُضيف للقائمة' : 'أُضيفت العدسة للقائمة');
    setRx(rx0());   // تصفير الدرجات والعدد للعدسة الجاية
  };
  const groups = byType(cart.map((o, i) => [o, i]), ([o]) => o.type).map(([type, rows]) => ({ type, rows }));
  const listText = () => `طلب من ${shop?.name || ''}\n` + groups.map((g) => `\n${typeOf(g.type).label}:\n` + g.rows.map(([o]) =>
    `  ${rxText(o)}${o.note ? ` — ${o.note}` : ''}`).join('\n')).join('\n') + `\n\nالمجموع: ${countText(cart)}${delivery ? `\nالتوصيل: ${deliveryLabel(delivery)}` : ''}${gnote ? `\nملاحظة: ${gnote}` : ''}`;
  const copy = async () => { try { await navigator.clipboard.writeText(listText()); toast('تم نسخ القائمة'); } catch { prompt('انسخ القائمة', listText()); } };
  const send = async () => {
    if (!cart.length || busy || !shop) return;
    if (cart.length > 200) return setErr('الطلب الواحد أقصى شي 200 سطر، قسّمه على طلبين');
    if (!cart.every(okLine)) return setErr('في سطر غير صحيح بالقائمة، احذفه وأضفه من جديد');
    setBusy(true);
    const sig = JSON.stringify([cart, gnote.trim(), delivery]);
    let p = null; try { p = JSON.parse(localStorage.getItem(PEND) || 'null'); } catch {}
    const retry = p?.sig === sig, batch = retry ? p.batch : uuid();   // نفس القائمة بعد فشل سابق = نفس الدفعة
    try { localStorage.setItem(PEND, JSON.stringify({ sig, batch })); } catch {}
    const rows = cart.map((o, i) => ({ batch, shop_id: shop.id, ...(delivery && { delivery }), type: o.type, sph: o.sph, cyl: o.cyl, axis: o.axis ?? null, add_pw: o.add, qty: o.qty, eye: o.eye ?? null, ...(o.color && { color: o.color }),
      note: ((i === 0 && gnote.trim() ? `ملاحظة الطلب: ${gnote.trim()}` : '') + (i === 0 && gnote.trim() && o.note ? ' | ' : '') + (o.note || '')).slice(0, 400) || null }));
    let error = null;
    const ex = retry ? await sb.from('orders').select('id').eq('batch', batch).limit(1) : { data: [] };
    if (ex.error) error = ex.error;
    else if (!ex.data?.length) ({ error } = await sb.from('orders').insert(rows));   // إذا انحفظت سابقاً لا تُدخل مرة ثانية
    setBusy(false);
    if (error?.code === 'PGRST204' || (error?.code === '42501' && cart.some((o) => NEW_TYPES.test(o.type) || o.color))) return setErr('الأنواع الجديدة تحتاج تحديث قاعدة البيانات (ملف schema.sql)، بلّغ الإدارة. قائمتك محفوظة');
    if (error) return setErr(navigator.onLine === false ? 'ماكو إنترنت. القائمة محفوظة، أرسلها لما يرجع الاتصال' : arErr(error, 'تعذّر إرسال الطلب، حاول مرة ثانية'));
    try { localStorage.removeItem(PEND); } catch {}
    setCart([]); setGnote(''); setDelivery(''); setErr(''); setView('home'); load(); toast('تم إرسال الطلب'); goMine('all');
  };
  useBack(tab === 'new' && view !== 'home', () => go('home'));   // زر الرجوع: من شاشة النوع/القائمة إلى الأنواع
  useBack(tab !== 'new', () => setTab('new'));
  const bar = cart.length > 0 && tab === 'new' && view !== 'sum';

  return (<main className={bar ? 'has-bar' : ''} style={{ maxWidth: 820 }}>
    <div className="adm-top"><h1>أهلاً{shop ? `، ${shop.name}` : ''}</h1>
      <div className="icons"><button className={'ib' + (tab === 'settings' ? ' on' : '')} title="الإعدادات" aria-label="الإعدادات" onClick={() => setTab(tab === 'settings' ? 'new' : 'settings')}><Gear /></button>
        <button className={'ib bellb' + (tab === 'notices' ? ' on' : '')} title="الإشعارات" aria-label="الإشعارات" onClick={() => { setTab(tab === 'notices' ? 'new' : 'notices'); askWebNotify(savePushShop); }}>
          <BellX off={!sound} />{unread > 0 && <i className="dot">{unread > 9 ? '9+' : unread}</i>}</button>
        <button className="ib" title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={() => setAskOut(true)}><Out /></button></div></div>
    <div className="tabs">
      <button className={tab === 'new' ? 'on' : ''} onClick={() => setTab('new')}><Plus /> طلب جديد{cart.length > 0 && <i className="badge soft">{total}</i>}</button>
      <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}><List /> طلباتي{nAsk > 0 && <i className="badge">{nAsk}</i>}</button>
    </div>
    {askOut && <Confirm title="تسجيل الخروج" text="هل تريد تسجيل الخروج من حسابك؟" ok="تأكيد الخروج" cancel="إلغاء" onOk={() => { setAskOut(false); out(); }} onCancel={() => setAskOut(false)} />}
    {flash && <div className="toast" style={{ bottom: 'auto', top: 'calc(70px + var(--sat))' }}><Bell /> {flash}</div>}
    {!shop && off && <p className="err errbar">ماكو اتصال. نعيد المحاولة تلقائياً، وحسابك وقائمتك محفوظة</p>}
    {net !== true && <p className="err errbar" onClick={load}>{net === false ? 'تعذّر تحميل الطلبات، تأكد من الإنترنت. يعيد المحاولة تلقائياً (اضغط للتحديث)'
      : `تعذّر تحميل الطلبات: ${net} — قاعدة البيانات تحتاج تحديث (ملف supabase/schema.sql)، بلّغ إدارة المعرض`}</p>}

    {tab === 'mine' && <>
      <div className="stats">
        <button className="stat" onClick={() => goMine('new')}><b>{cnt('new')}</b><span>قيد المراجعة</span></button>
        <button className="stat" onClick={() => goMine('available')}><b>{cnt('available')}</b><span>متوفر</span></button>
        <button className="stat" onClick={() => goMine('baghdad')}><b className={nAsk ? 'hot' : ''}>{nAsk}</b><span>بانتظار قرارك (بغداد)</span></button>
        <button className="stat" onClick={() => goMine('all')}><b>{cnt('confirmed')}</b><span>مثبّتة من بغداد</span></button>
      </div>
      {err && <p className="err errbar" onClick={() => setErr('')}>{err}</p>}
      <History hist={hist} f={mf} setF={setMf} reload={load} setErr={setErr} onToast={toast} more={more} older={older} onOlder={loadOlder} onAgain={again} />
      <p className="foot"><Link href="/privacy/">سياسة الخصوصية</Link></p>
    </>}

    {tab === 'settings' && <>{err && <p className="err errbar" onClick={() => setErr('')}>{err}</p>}
      <Settings sound={sound} onToggle={toggleSound} onRetry={() => registerPush(savePushShop, true)} save={savePushShop} onLogout={() => setAskOut(true)}>{shop && <PassCard shop={shop} />}</Settings></>}

    {tab === 'notices' && (notices === null ? <div className="card"><p className="m">تعذّر تحميل الإشعارات.</p></div> : <><button className="linkbtn setl" onClick={() => setTab('settings')}>⚙ إعدادات الإشعارات والنغمة</button><NoticeList items={notices} seen={seen} /></>)}

    {tab === 'new' && view === 'home' && <>
      {shop && <PushPrompt on={sound} onAsk={() => registerPush(savePushShop, true)} />}
      <p className="m" style={{ margin: '0 0 6px' }}>اختر اللي تريده</p>
      {SECTIONS.map(([sec, title]) => <section key={sec}><h2 className="sech">{title}</h2><div className="tiles">{TILES.filter((x) => kindOf(x.variants?.[0].key || x.key) === sec).map((x, i) => { const n = cart.filter((o) => tileOfType(o.type).key === x.key).length; return (
        <button key={x.key} className="tile" style={{ '--ac': x.accent, animationDelay: `${i * 60}ms` }} onClick={() => { setCur(x.key); setClr(''); setErr(''); go('type'); }}>
          {x.badge && <Badge t={x} />}{n > 0 && <i className="cnt">{n} بالطلب</i>}
          <GlassesArt k={x.key} width={112} /><b>{x.label}</b><span className="en">{x.en}</span></button>); })}</div></section>)}
    </>}

    {tab === 'new' && view === 'type' && <>
      <button className="back" onClick={() => go('home')}>← كل الأنواع</button>
      <div className="card hero2" style={{ borderTop: `4px solid ${tile.accent}` }}>
        <GlassesArt k={tile.key} c={tile.variants ? color : undefined} width={120} />
        <div><h2 style={{ margin: 0 }}>{t.kind === 'ready' ? t.label : tile.label}</h2><div className="m" dir="ltr" style={{ textAlign: 'start' }}>{tile.en}</div><div style={{ marginTop: 4 }}>{tile.desc}</div></div></div>
      <div className="swit">{TILES.map((x) => { const n = cart.filter((o) => tileOfType(o.type).key === x.key).length; return (
        <button key={x.key} className={x.key === cur ? 'on' : ''} onClick={() => { setCur(x.key); setClr(''); setErr(''); }}>{kindOf(x.key) === 'ready' ? typeOf(x.key).label : x.label}{n > 0 && <i className="badge">{n}</i>}</button>); })}</div>
      {tile.variants && <div className="card"><label>اللون</label><div className="seg big">{tile.variants.map((v) => <button key={v.color} className={color === v.color ? 'on ' + v.color : ''} onClick={() => setColor(v.color)}>{v.label}</button>)}</div></div>}
      {t.kind === 'contact' && <div className="card"><label>اللون</label><div className="clrs">{COLORS.map(([n, img]) => <button key={n} type="button" aria-pressed={clr === n} className={clr === n ? 'on' : ''} onClick={() => { setClr(clr === n ? '' : n); setErr(''); }}><img src={`${BASE}/colors/${img}.webp`} alt="" width="64" height="64" />{n}</button>)}</div></div>}
      <div className="card rx"><table className="rxt" dir="ltr"><thead><tr>{t.kind !== 'item' && <th>SPH</th>}{!t.kind && <th>CYL</th>}{t.hasAxis && <th>AXIS</th>}{t.hasAdd && <th>ADD</th>}<th>العدد</th></tr></thead>
        <tbody><tr>
          {t.kind !== 'item' && <td><select aria-label="SPH" value={rx.sph} onChange={(x) => setR({ sph: +x.target.value })}>{SPH.map(num)}</select></td>}
          {!t.kind && <td><select aria-label="CYL" value={rx.cyl} onChange={(x) => setR({ cyl: +x.target.value, ...(+x.target.value === 0 && { axis: '' }) })}>{CYL.map(num)}</select></td>}
          {t.hasAxis && <td><input aria-label="AXIS" type="number" inputMode="numeric" min="0" max="180" placeholder={needAxis ? '0-180' : '—'} disabled={!needAxis}
            value={rx.axis} onChange={(x) => setR({ axis: x.target.value === '' ? '' : String(Math.min(180, Math.max(0, parseInt(x.target.value) || 0))) })} /></td>}
          {t.hasAdd && <td><select aria-label="ADD" value={rx.add} onChange={(x) => setR({ add: +x.target.value })}>{ADD.map(num)}</select></td>}
          <td><input ref={qtyRef} aria-label="العدد" inputMode="numeric" pattern="[0-9]*" maxLength={3} autoComplete="off" placeholder="1" value={rx.qty} onFocus={(e) => e.target.select()} onChange={(x) => { setR({ qty: normDigits(x.target.value) }); setErr(''); }} /></td>
        </tr></tbody></table>
        {t.hasAxis && <p className="m" style={{ margin: '4px 6px 0' }}>المحور (AXIS) يُكتب فقط إذا CYL مو صفر.</p>}</div>
      <div className="card"><input maxLength="120" placeholder={t.kind === 'contact' ? 'لون ثاني أو ملاحظة (اختياري)' : t.kind ? 'اللون أو ملاحظة (اختياري)' : 'ملاحظة (اختياري)'} value={note} onChange={(e) => setNote(e.target.value)} /><br /><br /><button onClick={addItem}><Plus /> أضف للطلب</button>
        {err && <p className="err">{err}</p>}</div>
      {cart.some((o) => tileOfType(o.type).key === cur) && <div className="card"><b>أضفت من {tile.label}</b>
        <TypeGroups rows={cart.map((o, i) => [o, i]).filter(([o]) => tileOfType(o.type).key === cur)} of={([o]) => o.type} heads={!!tile.variants} className="rows plain">{([o, i]) =>
          <li key={i} className="srow"><Line o={{ ...o, add_pw: o.add }} /><button className="ib sm-ib danger" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></li>}</TypeGroups></div>}
    </>}

    {tab === 'new' && view === 'sum' && <>
      <button className="back" onClick={() => go('home')}>← إضافة نوع آخر</button>
      <div className="card sumh"><div><h2 style={{ margin: 0 }}>قائمة الطلب</h2><div className="m">{shop?.name} · {new Date().toLocaleDateString('ar-IQ')}</div></div>
        <div className="tot"><b>{total}</b><span>{cart.some((o) => ['item', 'ready'].includes(kindOf(o.type))) ? 'المجموع' : 'عدسة'}</span></div></div>
      {!groups.length && <div className="card"><p className="m">القائمة فاضية. ارجع واختر اللي تريده.</p></div>}
      {cart.length > 0 && <div className="card sumlist">   {/* كل نوع: عنوان وتحته الدرجات بينها / والعدد مقابلها */}
        <TypeGroups rows={cart.map((o, i) => [o, i])} of={([o]) => o.type} className="rows plain">{([o, i]) =>
          <li key={i} className="srow"><Line o={{ ...o, add_pw: o.add }} /><QtyEdit qty={o.qty} onSave={(n) => setCart((c) => c.map((x, j) => (j === i ? { ...x, qty: n } : x)))} /><button className="ib sm-ib danger" aria-label="حذف" onClick={() => setCart(cart.filter((_, j) => j !== i))}><Trash /></button></li>}</TypeGroups></div>}
      {cart.length > 0 && <div className="card dlv">
        <label className="chk"><input type="checkbox" checked={delivery === 'second'} onChange={(e) => setDelivery(e.target.checked ? 'second' : '')} /><Truck className="ic" /> طلب توصيل مباشر<small className="fee">بعد العصر · 3000 د.ع</small></label></div>}
      {cart.length > 0 && <div className="card"><label>ملاحظة على الطلب كله</label><input maxLength="120" placeholder="مثال: مستعجل" value={gnote} onChange={(e) => setGnote(e.target.value)} />
        {err && <p className="err">{err}</p>}
        <div className="mf"><button className="sendbtn" onClick={send} disabled={busy}><Send /> إرسال الطلب</button><button className="sec" onClick={copy}>نسخ القائمة</button></div>
        <p className="m" style={{ margin: '8px 0 0' }}>بعد الإرسال تصل القائمة للإدارة وتتابع حالتها من «طلباتي».</p></div>}
    </>}

    {bar && <div className="cartbar"><div><b>{countText(cart)}</b><span className="m"> · {cart.length} سطر · {groups.length} أنواع</span></div><button onClick={() => go('sum')}>عرض القائمة ←</button></div>}
  </main>);
}
