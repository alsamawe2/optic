'use client';
import { useEffect, useState } from 'react';
import { normDigits, qtyErr, qtyVal } from '@/lib/lenses';
// عدد العدسات بقائمة الطلب: يتعدّل بمكانه. إذا انكتب رقم غير صحيح يرجع للعدد السابق
export default function QtyEdit({ qty, onSave }) {
  const [v, setV] = useState(String(qty));
  useEffect(() => { setV(String(qty)); }, [qty]);
  const done = () => { if (v.trim() === '' || qtyErr(v)) return setV(String(qty)); const n = qtyVal(v); setV(String(n)); if (n !== qty) onSave(n); };
  return (<input className="qedit" aria-label="تعديل العدد" inputMode="numeric" maxLength={3} autoComplete="off" value={v} onFocus={(e) => e.target.select()}
    onChange={(e) => setV(normDigits(e.target.value))} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />);
}
