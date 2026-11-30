import { typeOf, fmt } from '@/lib/lenses';
// عرض سطر عدسة بشكل منظم: النوع + العين + العدد، وتحتها الدرجات كأزرار صغيرة
export default function Line({ o }) {
  const add = +o.add_pw;
  return (<div className="ln">
    <div className="ln-top"><b>{typeOf(o.type)?.label || o.type}</b>
      <span className={'eyeb ' + (o.eye === 'R' ? 'r' : 'l')}>{o.eye === 'R' ? 'يمين' : 'يسار'}</span>
      <span className="qty">×{o.qty}</span></div>
    <div className="vals" dir="ltr"><span>SPH {fmt(+o.sph)}</span><span>CYL {fmt(+o.cyl)}</span>{add > 0 && <span>ADD {fmt(add)}</span>}</div>
    {o.note && <div className="m">{o.note}</div>}
    {o.admin_note && <div className="adm">الإدارة: {o.admin_note}</div>}
  </div>);
}
