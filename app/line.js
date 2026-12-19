import { typeOf, fmt } from '@/lib/lenses';
import { shortOf } from '@/lib/status';
// عرض سطر عدسة: النوع + العدد، وتحتها الدرجات من اليسار لليمين (SPH، CYL، AX، ADD)، والنقص إذا موجود
export default function Line({ o }) {
  const add = +o.add_pw, short = o.status === 'baghdad' || (o.status === 'confirmed' && o.short_qty > 0) ? shortOf(o) : 0;
  return (<div className="ln">
    <div className="ln-top"><b>{typeOf(o.type)?.label || o.type}</b>
      {o.eye && <span className={'eyeb ' + (o.eye === 'R' ? 'r' : 'l')}>{o.eye === 'R' ? 'يمين' : 'يسار'}</span>}
      <span className="qty">×{o.qty}</span>
      {short > 0 && short < o.qty && <span className="short">متوفر {o.qty - short} · نقص {short}</span>}
      {short > 0 && short >= o.qty && o.status === 'baghdad' && <span className="short">نقص {short}</span>}</div>
    <div className="vals" dir="ltr"><span><i>SPH</i>{fmt(+o.sph)}</span><span><i>CYL</i>{fmt(+o.cyl)}</span>
      {o.axis != null && <span><i>AX</i>{o.axis}°</span>}{add > 0 && <span><i>ADD</i>{fmt(add)}</span>}</div>
    {o.note && <div className="m">{o.note}</div>}
    {o.admin_note && <div className="adm">الإدارة: {o.admin_note}</div>}
  </div>);
}
