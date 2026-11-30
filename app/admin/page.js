'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminOrders from './orders';
import { Edit, Key, Trash } from '../icons';
import { sb, tempClient, emailOf } from '@/lib/supabase';
import { normPhone } from '@/lib/lenses';
export default function Admin() {
  const router = useRouter(), [key, setKey] = useState(''), [tab, setTab] = useState('orders'), [shops, setShops] = useState(null), [e, setE] = useState(''), [f, setF] = useState({ name: '', whatsapp: '', password: '' });
  const load = async (k = key) => { const { data, error } = await sb.rpc('admin_list_shops', { p_key: k }); if (error) { setShops(null); setE(error.message); return false; } setE(''); setShops(data); try { sessionStorage.setItem('ak', k); } catch {} return true; };
  const out = () => { try { sessionStorage.removeItem('ak'); } catch {} router.replace('/'); };
  useEffect(() => {
    let k = ''; try { k = sessionStorage.getItem('ak') || ''; } catch {}
    if (!k) return router.replace('/');
    setKey(k); load(k).then((ok) => ok || out());
  }, []); // eslint-disable-line
  const add = async () => {
    const wa = normPhone(f.whatsapp);
    if (!f.name.trim() || wa.length < 10 || f.password.length < 6) return setE('الاسم + رقم واتساب صحيح + كلمة سر 6 أحرف على الأقل');
    const { data, error } = await tempClient().auth.signUp({ email: emailOf(wa), password: f.password });
    if (error) return setE(/already/i.test(error.message) ? 'الرقم مسجل مسبقاً' : error.message);
    if (!data.user?.identities?.length) return setE('الرقم مسجل مسبقاً');
    const r = await sb.rpc('admin_add_shop', { p_key: key, p_id: data.user.id, p_name: f.name.trim(), p_whatsapp: wa });
    if (r.error) return setE(r.error.message);
    setF({ name: '', whatsapp: '', password: '' }); load();
  };
  const reset = async (s) => { const p = prompt('كلمة السر الجديدة (6+ أحرف)'); if (!p) return; const { error } = await sb.rpc('admin_reset_password', { p_key: key, p_whatsapp: s.whatsapp, p_password: p }); error ? setE(error.message) : alert('تم'); };
  const edit = async (s) => {
    const name = prompt('اسم المحل', s.name); if (name === null) return;
    const wa = prompt('رقم واتساب المحل', s.whatsapp); if (wa === null) return;
    const { error } = await sb.rpc('admin_update_shop', { p_key: key, p_id: s.id, p_name: name, p_whatsapp: normPhone(wa) });
    error ? setE(error.code === '23505' ? 'الرقم مسجل لمحل آخر' : error.message) : load();
  };
  const del = async (s) => {
    if (!confirm(`حذف "${s.name}" نهائياً مع مخزونه وطلباته؟`)) return;
    const { error } = await sb.rpc('admin_delete_shop', { p_key: key, p_id: s.id }); error ? setE(error.message) : load();
  };
  return (<main style={{ maxWidth: 900 }}><h1>لوحة الإدارة</h1>
    <div className="row" style={{ justifyContent: 'flex-end' }}><button className="sec" style={{ flex: '0 0 auto' }} onClick={out}>تسجيل خروج</button></div>
    {e && <p className="err">{e}</p>}
    {shops && <div className="chips"><button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>الطلبات</button><button className={tab === 'shops' ? 'on' : ''} onClick={() => setTab('shops')}>المحلات</button></div>}
    {shops && tab === 'orders' && <AdminOrders adminKey={key} setE={setE} />}
    {shops && tab === 'shops' && <><div className="card"><h2>إضافة محل</h2>
      <input placeholder="اسم المحل" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} /><br /><br />
      <input dir="ltr" inputMode="tel" placeholder="رقم واتساب المحل 07xxxxxxxxx" value={f.whatsapp} onChange={(x) => setF({ ...f, whatsapp: x.target.value })} /><br /><br />
      <input placeholder="كلمة السر" value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} /><br /><br /><button onClick={add}>حفظ</button></div>
      <div className="card"><h2>المحلات ({shops.length})</h2><ul className="rows">{shops.map((s) => <li key={s.id} className="item shop">
        <span className="avatar">{s.name.trim().charAt(0)}</span>
        <div className="grow"><b>{s.name}</b><div><a dir="ltr" className="m" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">{s.whatsapp}</a></div></div>
        <div className="icons"><button className="ib" title="تعديل" aria-label="تعديل" onClick={() => edit(s)}><Edit /></button>
          <button className="ib" title="كلمة سر" aria-label="كلمة سر" onClick={() => reset(s)}><Key /></button>
          <button className="ib danger" title="حذف" aria-label="حذف" onClick={() => del(s)}><Trash /></button></div></li>)}</ul></div></>}
  </main>);
}
