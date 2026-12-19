import { typeOf, rxText } from './lenses';
export const STATUS = {
  new: { label: 'قيد المراجعة', cls: 's-new' },
  available: { label: 'متوفر', cls: 's-ok' },
  baghdad: { label: 'غير متوفر: طلب بغداد', cls: 's-bag' },
  confirmed: { label: 'تم تثبيت طلب بغداد', cls: 's-conf' },
  cancelled: { label: 'ملغي', cls: 's-can' },
};
export const lineText = (o, qty = o.qty) => `${typeOf(o.type)?.label || o.type} | ${rxText({ ...o, qty })}`;
// النقص بسطر بغداد: short_qty، والطلبات القديمة (0) = السطر كله
export const shortOf = (o) => (o.short_qty > 0 ? o.short_qty : o.qty);
export const groupBatches = (rows) => {
  const m = new Map();
  rows.forEach((r) => { if (!m.has(r.batch)) m.set(r.batch, []); m.get(r.batch).push(r); });
  return [...m.values()];
};
