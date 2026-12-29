'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { groupBatches } from '@/lib/status';
import AdminOrders from './orders';
import AdminShops from './shops';
import Accounts from './accounts';
import { List, Store, Out, Bell, BellX, Gear, Ledger } from '../icons';
import { useBack } from '@/lib/back';
import { beep } from '@/lib/beep';
import { NoticeList, Broadcast, PushPrompt } from '../notices';
import Settings from '../settings';
import { StaffCard, KeyCard, ApproveCard } from './staffcards';
import { getAk, clearAk } from '@/lib/adminKey';
import { ready } from '@/lib/store';
import { startPoll } from '@/lib/poll';
import Confirm from '../confirm';
import { registerPush, unregisterPush, sysNotify, askWebNotify, getSeen, setSeen, alertsOn, setAlerts, savePushAdmin } from '@/lib/push';
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export default function Admin() {
  const router = useRouter();
  const [key, setKey] = useState(''), [tab, setTab] = useState('orders'), [of, setOf] = useState('new');
  const [me, setMe] = useState(null), [askOut, setAskOut] = useState(false), [shops, setShops] = useState(null), [rows, setRows] = useState([]), [e, setE] = useState(''), [sound, setSound] = useState(true), [flash, setFlash] = useState('');
  const prevNew = useRef(null), prevNote = useRef(null);
  const sig = useRef(null), upd = useRef(null), allRef = useRef(false);   // البصمة + آخر تعديل محمّل + كل السجل؟
  const [notices, setNotices] = useState(null), [seen, setSeenS] = useState(0);   // null = جدول الإشعارات غير موجود (SQL قديم)

  const isAdmin = me?.r === 'admin';   // المشرف: بدون الحسابات وحذف/تعطيل المحل (والسيرفر يتحقق نفسه، هذا إخفاء للأزرار فقط)
  const out = useCallback(async (k, why) => {
    await unregisterPush();
    try { const t = k || getAk(); if (t) await sb.rpc('admin_logout', { p_key: t }); } catch {}   // ينهي الجلسة بالسيرفر
    clearAk();
    router.replace(why ? '/?out=admin' : '/');
  }, [router]);
  const call = useCallback(async (fn, args) => {
    const { error } = await sb.rpc(fn, { p_key: key, ...args });
    if (error) { setE(error.message); if (/مفتاح/.test(error.message)) out(key, 1); return false; } setE(''); return true;
  }, [key, out]);
  // الطلبات: آخر 30 يوم (أو كل السجل)، أو فقط اللي تغيّر بعد since. SQL قديم (بدون المعاملات): الطريقة القديمة
  const listOrders = (k, since) => sb.rpc('admin_list_orders', since ? { p_key: k, p_since: since } : { p_key: k, p_days: allRef.current ? null : 30 })
    .then((r) => (r.error?.code === 'PGRST202' ? sb.rpc('admin_list_orders', { p_key: k }) : r));
  const maxUpd = (rs, m = null) => rs.reduce((a, o) => (o.updated_at && (!a || o.updated_at > a) ? o.updated_at : a), m);
  const reload = useCallback(async (k = key) => {   // تحميل كامل (أول مرة، حذف، تغيير بالمحلات)
    const pg = await sb.rpc('admin_ping', { p_key: k }); sig.current = !pg.error && typeof pg.data === 'string' ? pg.data.split('|') : null;   // البصمة قبل البيانات
    const [s, o, n] = await Promise.all([sb.rpc('admin_list_shops', { p_key: k }), listOrders(k), sb.rpc('admin_list_notices', { p_key: k })]);
    if (!n.error) setNotices(n.data || []);
    if (s.error) { setE(s.error.message); return /مفتاح/.test(s.error.message) ? 'bad' : 'err'; }
    setShops(s.data);                       // المحلات تظهر حتى لو فشل تحميل الطلبات
    if (o.error) setE('تعذر تحميل الطلبات: ' + o.error.message + ' — شغّل ملف supabase/schema.sql الجديد بـ SQL Editor ثم حدّث الصفحة');
    else { setRows(o.data || []); upd.current = maxUpd(o.data || []); }
    return 'ok';
  }, [key]); // eslint-disable-line
  // كل 15 ثانية: سؤال صغير (admin_ping)، ويحمّل بس اللي تغيّر: سطور الطلبات المعدّلة أو الإشعارات
  const sync = useCallback(async (k = key) => {
    if (!k) return;
    const pg = await sb.rpc('admin_ping', { p_key: k });
    if (pg.error) {
      if (/مفتاح/.test(pg.error.message)) return out(k, 1);   // الجلسة انتهت
      if (pg.error.code === 'PGRST202') return reload(k);  // SQL قديم: تحميل كامل مثل قبل
      throw pg.error;                                       // انقطاع/مهلة: الاستطلاع يتراجع تدريجياً
    }
    if (typeof pg.data !== 'string') return reload(k);
    const c = pg.data.split('|'), p = sig.current;
    if (!p || c[1] !== p[1] || c[3] !== p[3] || (c[0] !== p[0] && !upd.current)) return reload(k);   // حذف / محل جديد أو محذوف
    sig.current = c;
    await Promise.all([
      c[0] !== p[0] && listOrders(k, upd.current).then(({ data, error }) => {
        if (error || !data) return;
        upd.current = maxUpd(data, upd.current);
        setRows((prev) => { const m = new Map(prev.map((o) => [o.id, o])); data.forEach((o) => m.set(o.id, o));
          return [...m.values()].sort((a, b) => (a.created_at === b.created_at ? a.id - b.id : a.created_at < b.created_at ? 1 : -1)); });
      }),
      c[2] !== p[2] && sb.rpc('admin_list_notices', { p_key: k }).then(({ data, error }) => { if (!error) setNotices(data || []); }),
    ]);
  }, [key, reload, out]); // eslint-disable-line
  const loadAll = () => { if (allRef.current) return; allRef.current = true; reload(); };   // «كل السجل» بفلتر التاريخ

  useEffect(() => {
    let stop = false, t = 0, k = '';
    const who = (n = 0) => sb.rpc('admin_me', { p_key: k }).then(({ data, error }) => {   // الرتبة من السيرفر
      if (stop) return;
      if (error && /مفتاح/.test(error.message)) return out(k, 1);
      if (!error && data) return setMe(data);
      if (error?.code === 'PGRST202') return setMe({ r: 'admin', n: 'المدير', legacy: true });   // قاعدة قديمة = مدير مثل قبل
      t = setTimeout(() => who(n + 1), Math.min(30000, 2000 * 2 ** n));   // انقطاع: نعيد المحاولة وما نفترض أنه مدير
    });
    ready().then(() => {
      if (stop) return;
      k = getAk(); setSound(alertsOn()); if (!k) return router.replace('/');
      setKey(k); setSeenS(getSeen('admin')); who();
      reload(k).then((r) => { if (r === 'bad') return out(k, 1); if (r === 'ok' && alertsOn()) registerPush(savePushAdmin(k)); });
    });
    return () => { stop = true; clearTimeout(t); };
  }, []); // eslint-disable-line
  useEffect(() => {   // إشعار Firebase وصل والتطبيق مفتوح: حدّث فوراً. الضغط على الإشعار: افتح الطلبات
    const r = () => sync(), o = () => setTab('orders');
    window.addEventListener('push-received', r); window.addEventListener('push-open', o);
    return () => { window.removeEventListener('push-received', r); window.removeEventListener('push-open', o); };
  }, [sync]);
  useEffect(() => {   // يستمر حتى والصفحة بالخلفية (السؤال صغير) حتى يوصل تنبيه الطلب الجديد
    if (!key) return;
    return startPoll(() => sync(), 15000);   // ما يتراكم، تأخير عشوائي، وتراجع عند الفشل
  }, [key, sync]);

  const batches = useMemo(() => groupBatches(rows), [rows]);
  const nNew = batches.filter((g) => g.some((o) => o.status === 'new')).length;
  const nBag = rows.filter((o) => o.status === 'baghdad').length, nConf = rows.filter((o) => o.status === 'confirmed').length;
  const today = batches.filter((g) => new Date(g[0].created_at).getTime() >= startOfDay()).length;
  const active = shops ? shops.filter((s) => !s.disabled).length : 0;

  const ft = useRef(0), toast = useCallback((m, ms = 3000) => { clearTimeout(ft.current); setFlash(m); ft.current = setTimeout(() => setFlash(''), ms); }, []);
  const ping = useCallback((t, b) => { toast(t, 4000); if (sound) { beep(); sysNotify(t, b); } }, [sound, toast]);
  useEffect(() => { // إشعار عند وصول طلب جديد + عدّاد بعنوان التبويب (إذا جدول الإشعارات مو موجود بعد)
    document.title = nNew ? `(${nNew}) لوحة الإدارة` : 'لوحة الإدارة';
    if (notices === null && prevNew.current !== null && nNew > prevNew.current) ping('وصل طلب جديد');
    if (shops) prevNew.current = nNew;
  }, [nNew, shops, notices, ping]);
  const mine = (notices || []).filter((n) => n.target === 'admin'), maxId = mine[0]?.id || 0, unread = mine.filter((n) => n.id > seen).length;
  useEffect(() => {   // إشعار جديد للمدير (طلب جديد، قرار محل على بغداد)
    if (notices === null) return;
    if (prevNote.current !== null && maxId > prevNote.current) { const n = mine[0]; ping(n.title, n.body); }
    prevNote.current = maxId;
  }, [maxId]); // eslint-disable-line
  useEffect(() => { if (tab === 'notices' && maxId > seen) { setSeen('admin', maxId); setSeenS(maxId); } }, [tab, maxId, seen]);
  useEffect(() => () => { document.title = 'أنس للبصريات'; }, []);
  // إلغاء الإشعارات: لا صوت ولا إشعار بالموبايل (توكن الجهاز ينشال). التشغيل يرجعها
  const toggleSound = () => { const v = !sound; setSound(v); setAlerts(v); if (v) { registerPush(savePushAdmin(key), true); beep(); } else unregisterPush(); };
  useBack(tab !== 'orders', () => setTab('orders'));
  const sendAll = async (t, b) => { const ok = await call('admin_broadcast', { p_title: t, p_body: b }); if (ok) { sync(); toast('تم إرسال التبليغ لكل المحلات'); } return ok; };
  const delNotice = (n) => confirm('حذف هذا التبليغ؟') && call('admin_delete_notice', { p_id: n.id }).then((ok) => ok && sync());
  const go = (t, f) => { setTab(t); if (f) setOf(f); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (<main style={{ maxWidth: 1000 }}>
    <div className="adm-top"><h1>{isAdmin || !me ? 'لوحة الإدارة' : 'لوحة المشرف'}{me && !isAdmin && <small className="whoami">{me.n}</small>}</h1>
      <div className="icons"><button className={'ib' + (tab === 'settings' ? ' on' : '')} title="الإعدادات" aria-label="الإعدادات" onClick={() => setTab(tab === 'settings' ? 'orders' : 'settings')}><Gear /></button>
        <button className={'ib bellb' + (tab === 'notices' ? ' on' : '')} title="الإشعارات" aria-label="الإشعارات" onClick={() => { setTab(tab === 'notices' ? 'orders' : 'notices'); askWebNotify(savePushAdmin(key)); }}>
          <BellX off={!sound} />{unread > 0 && <i className="dot">{unread > 9 ? '9+' : unread}</i>}</button>
        <button className="ib" title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={() => setAskOut(true)}><Out /></button></div></div>
    {shops && <>
      <div className="stats">
        <button className="stat" onClick={() => go('orders', 'new')}><b className={nNew ? 'hot' : ''}>{nNew}</b><span>طلبات جديدة</span></button>
        <button className="stat" onClick={() => go('orders', 'bag')}><b>{nBag}</b><span>بانتظار تثبيت بغداد{nConf ? ` · مثبّت ${nConf}` : ''}</span></button>
        <button className="stat" onClick={() => go('orders', 'all')}><b>{today}</b><span>طلبات اليوم</span></button>
        <button className="stat" onClick={() => go('shops')}><b>{active}</b><span>محل فعّال{shops.length - active ? ` · معطّل ${shops.length - active}` : ''}</span></button>
      </div>
      <div className="tabs">
        <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}><List /> الطلبات{nNew > 0 && <i className="badge">{nNew}</i>}</button>
        <button className={tab === 'shops' ? 'on' : ''} onClick={() => setTab('shops')}><Store /> المحلات<i className="badge soft">{shops.length}</i></button>
        {isAdmin && <button className={tab === 'accounts' ? 'on' : ''} onClick={() => setTab('accounts')}><Ledger /> الحسابات</button>}
      </div></>}
    {askOut && <Confirm title="تسجيل الخروج" text="هل تريد تسجيل الخروج من لوحة الإدارة؟" ok="تأكيد الخروج" cancel="إلغاء" onOk={() => { setAskOut(false); out(); }} onCancel={() => setAskOut(false)} />}
    {flash && <div className="toast" style={{ bottom: 'auto', top: 'calc(70px + var(--sat))' }}><Bell /> {flash}</div>}
    {e && <p className="err errbar" onClick={() => setE('')}>{e} <small>(اضغط للإخفاء)</small></p>}
    {shops && tab === 'orders' && <PushPrompt on={sound} onAsk={() => registerPush(savePushAdmin(key), true)} />}
    {shops && tab === 'orders' && <AdminOrders rows={rows} call={call} reload={sync} f={of} setF={setOf} onAll={loadAll} isAdmin={isAdmin} />}
    {shops && tab === 'settings' && <Settings sound={sound} onToggle={toggleSound} onRetry={() => registerPush(savePushAdmin(key), true)} save={savePushAdmin(key)} onLogout={() => setAskOut(true)}>
      {isAdmin && !me?.legacy && <><ApproveCard adminKey={key} on={!!me?.approve} onChange={(v) => setMe((m) => ({ ...m, approve: v }))} /><KeyCard adminKey={key} onDone={() => alertsOn() && registerPush(savePushAdmin(key))} /><StaffCard adminKey={key} /></>}
    </Settings>}
    {shops && tab === 'notices' && <>
      <button className="linkbtn setl" onClick={() => setTab('settings')}>⚙ إعدادات الإشعارات والنغمة</button>
      {notices === null ? <div className="card"><p className="m">الإشعارات تحتاج تشغيل ملف supabase/schema.sql الجديد بـ SQL Editor.</p></div> : <>
        {isAdmin && <Broadcast onSend={sendAll} />}
        <NoticeList items={notices} seen={seen} onDelete={isAdmin ? delNotice : undefined} /></>}</>}
    {shops && tab === 'accounts' && isAdmin && <Accounts adminKey={key} />}
    {shops && tab === 'shops' && <AdminShops shops={shops} rows={rows} call={call} reload={reload} adminKey={key} setE={setE} isAdmin={isAdmin} />}
  </main>);
}
