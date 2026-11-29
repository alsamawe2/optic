'use client';
import { useState } from 'react';
const call = async (key, body, method) => {
  const r = await fetch('/api/admin/shops', { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', 'x-admin-key': key }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
};
export default function Admin() {
  const [key, setKey] = useState(''), [shops, setShops] = useState(null), [e, setE] = useState(''), [f, setF] = useState({ name: '', whatsapp: '', password: '' });
  const load = async () => { try { setShops(await call(key)); setE(''); } catch (x) { setE(x.message); } };
  const add = async () => { try { await call(key, f); setF({ name: '', whatsapp: '', password: '' }); load(); } catch (x) { setE(x.message); } };
  const reset = async (id) => { const password = prompt('كلمة السر الجديدة (6+ أحرف)'); if (password) try { await call(key, { id, password }, 'PATCH'); alert('تم'); } catch (x) { setE(x.message); } };
  return (<main style={{ maxWidth: 640 }}><h1>إدارة المحلات</h1>
    <div className="card"><div className="row"><input type="password" placeholder="مفتاح الأدمن" value={key} onChange={(x) => setKey(x.target.value)} /><button onClick={load}>دخول</button></div></div>
    {e && <p className="err">{e}</p>}
    {shops && <><div className="card"><h2>إضافة محل</h2>
      <input placeholder="اسم المحل" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} /><br /><br />
      <input dir="ltr" inputMode="tel" placeholder="رقم واتساب المحل 07xxxxxxxxx" value={f.whatsapp} onChange={(x) => setF({ ...f, whatsapp: x.target.value })} /><br /><br />
      <input placeholder="كلمة السر" value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} /><br /><br /><button onClick={add}>حفظ</button></div>
      <div className="card"><h2>المحلات ({shops.length})</h2><table className="l"><tbody>{shops.map((s) => <tr key={s.id}><td>{s.name}</td>
        <td dir="ltr"><a href={`https://wa.me/${s.whatsapp}`} target="_blank">{s.whatsapp}</a></td><td><button className="sec" onClick={() => reset(s.id)}>كلمة سر</button></td></tr>)}</tbody></table></div></>}
  </main>);
}
