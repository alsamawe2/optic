import { typeOf, tileOfType, rxSlash, byType, colorImg } from '@/lib/lenses';
import { BASE } from '@/lib/supabase';
import { shortOf } from '@/lib/status';
// سطر عدسة مختصر: الدرجات من اليسار لليمين بينها / (SPH / CYL / AX° / ADD) والعدد مقابلها.
// اسم النوع ما يتكرر بكل سطر: يطلع عنوان فوق مجموعته (TypeGroups)، أو بنفس السطر مع withType
export default function Line({ o, withType }) {
  const short = o.status === 'baghdad' || (o.status === 'confirmed' && o.short_qty > 0) ? shortOf(o) : 0;
  return (<div className="ln">
    {withType && <div className="ln-top"><b>{typeOf(o.type)?.label || o.type}</b></div>}
    <div className="rxl">{rxSlash(o) && <span className="rxv" dir="ltr">{rxSlash(o)}</span>}{o.color && <span className="clr">{colorImg(o.color) && <img src={`${BASE}/colors/${colorImg(o.color)}.webp`} alt="" width="20" height="20" />}{o.color}</span>}<span className="qn">عدد {o.qty}</span>
      {o.edited_at && <span className="chip edt" title={'عُدّل ' + new Date(o.edited_at).toLocaleString('ar-IQ')}>معدّل</span>}
      {o.eye && <span className={'eyeb ' + (o.eye === 'R' ? 'r' : 'l')}>{o.eye === 'R' ? 'يمين' : 'يسار'}</span>}
      {short > 0 && short < o.qty && <span className="short">متوفر {o.qty - short} · نقص {short}</span>}
      {short > 0 && short >= o.qty && o.status === 'baghdad' && <span className="short">نقص {short}</span>}</div>
    {o.note && <div className="m">{o.note}</div>}
    {o.admin_note && <div className="adm">الإدارة: {o.admin_note}</div>}
  </div>);
}

// عنوان النوع (مثال: بلوكات أزرق) بلون النوع
export const TypeHead = ({ type }) => <div className="tyh" style={{ '--ac': tileOfType(type)?.accent }}>{typeOf(type)?.label || type}</div>;

// العدسات مجمّعة حسب النوع: عنوان لكل نوع وتحته سطوره. children = (row) => <li>
export function TypeGroups({ rows, of, heads = true, className = 'rows', children }) {
  return byType(rows, of).map(([type, rs]) => (<div className="tg" key={type}>
    {heads && <TypeHead type={type} />}
    <ul className={className}>{rs.map(children)}</ul></div>));
}
