'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { groupBatches } from '@/lib/status';
import AdminOrders from './orders';
import AdminShops from './shops';
import { List, Store, Out, Bell, BellX } from '../icons';
import { useBack } from '@/lib/back';
import { beep } from '@/lib/beep';
import { NoticeList, Broadcast, NoticeToggle } from '../notices';
import { registerPush, unregisterPush, sysNotify, askWebNotify, getSeen, setSeen, alertsOn, setAlerts } from '@/lib/push';
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export default function Admin() {
  const router = useRouter();
  const [key, setKey] = useState(''), [tab, setTab] = useState('orders'), [of, setOf] = useState('new');
  const [shops, setShops] = useState(null), [rows, setRows] = useState([]), [e, setE] = useState(''), [sound, setSound] = useState(true), [flash, setFlash] = useState('');
  const prevNew = useRef(null), prevNote = useRef(null);
  const [notices, setNotices] = useState(null), [seen, setSeenS] = useState(0);   // null = جدول الإشعارات غير موجود (SQL قديم)

  const savePush = (k) => (t) => sb.rpc('admin_save_push_token', { p_key: k, p_token: t, p_platform: 'android' });
  const out = useCallback(async () => { await unregisterPush(); try { sessionStorage.removeItem('ak'); } catch {} router.replace('/'); }, [router]);
  const call = useCallback(async (fn, args) => {
    const { error } = await sb.rpc(fn, { p_key: key, ...args });
    if (error) { setE(error.message); return false; } setE(''); return true;
  }, [key]);
  const reload = useCallback(async (k = key) => {
    const [s, o, n] = await Promise.all([sb.rpc('admin_list_shops', { p_key: k }), sb.rpc('admin_list_orders', { p_key: k }), sb.rpc('admin_list_notices', { p_key: k })]);
    if (!n.error) setNotices(n.data || []);
    if (s.error) { setE(s.error.message); return /مفتاح/.test(s.error.message) ? 'bad' : 'err'; }
    setShops(s.data);                       // المحلات تظهر حتى لو فشل تحميل الطلبات
    if (o.error) setE('تعذر تحميل الطلبات: ' + o.error.message + ' — شغّل ملف supabase/schema.sql الجديد بـ SQL Editor ثم حدّث الصفحة');
    else setRows(o.data || []);
    return 'ok';
  }, [key]);

  useEffect(() => {
    let k = ''; try { k = sessionStorage.getItem('ak') || ''; setSound(alertsOn()); } catch {}
    if (!k) return router.replace('/');
    setKey(k); setSeenS(getSeen('admin'));
    reload(k).then((r) => { if (r === 'bad') return out(); if (r === 'ok' && alertsOn()) registerPush(savePush(k)); });
  }, []); // eslint-disable-line
  useEffect(() => {   // إشعار Firebase وصل والتطبيق مفتوح: حدّث فوراً. الضغط على الإشعار: افتح الطلبات
    const r = () => reload(), o = () => setTab('orders');
    window.addEventListener('push-received', r); window.addEventListener('push-open', o);
    return () => { window.removeEventListener('push-received', r); window.removeEventListener('push-open', o); };
  }, [reload]);
  useEffect(() => { if (!key) return; const t = setInterval(() => reload(), 15000); return () => clearInterval(t); }, [key, reload]);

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
  useEffect(() => () => { document.title = 'معرض أنس للبصريات'; }, []);
  // إلغاء الإشعارات: لا صوت ولا إشعار بالموبايل (توكن الجهاز ينشال). التشغيل يرجعها
  const toggleSound = () => { const v = !sound; setSound(v); setAlerts(v); if (v) { beep(); registerPush(savePush(key)); } else unregisterPush(); };
  useBack(tab !== 'orders', () => setTab('orders'));
  const sendAll = async (t, b) => { const ok = await call('admin_broadcast', { p_title: t, p_body: b }); if (ok) { reload(); toast('تم إرسال التبليغ لكل المحلات'); } return ok; };
  const delNotice = (n) => confirm('حذف هذا التبليغ؟') && call('admin_delete_notice', { p_id: n.id }).then((ok) => ok && reload());
  const go = (t, f) => { setTab(t); if (f) setOf(f); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (<main style={{ maxWidth: 1000 }}>
    <div className="adm-top"><h1>لوحة الإدارة</h1>
      <div className="icons"><button className={'ib bellb' + (tab === 'notices' ? ' on' : '')} title="الإشعارات" aria-label="الإشعارات" onClick={() => { setTab(tab === 'notices' ? 'orders' : 'notices'); askWebNotify(); }}>
          <BellX off={!sound} />{unread > 0 && <i className="dot">{unread > 9 ? '9+' : unread}</i>}</button>
        <button className="ib" title="خروج" aria-label="خروج" onClick={out}><Out /></button></div></div>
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
      </div></>}
    {flash && <div className="toast" style={{ bottom: 'auto', top: 'calc(70px + var(--sat))' }}><Bell /> {flash}</div>}
    {e && <p className="err errbar" onClick={() => setE('')}>{e} <small>(اضغط للإخفاء)</small></p>}
    {shops && tab === 'orders' && <AdminOrders rows={rows} call={call} reload={reload} f={of} setF={setOf} />}
    {shops && tab === 'notices' && <>
      <NoticeToggle on={sound} onToggle={toggleSound} />
      {notices === null ? <div className="card"><p className="m">الإشعارات تحتاج تشغيل ملف supabase/schema.sql الجديد بـ SQL Editor.</p></div> : <>
        <Broadcast onSend={sendAll} />
        <NoticeList items={notices} seen={seen} onDelete={delNotice} /></>}</>}
    {shops && tab === 'shops' && <AdminShops shops={shops} rows={rows} call={call} reload={reload} adminKey={key} setE={setE} />}
  </main>);
}
