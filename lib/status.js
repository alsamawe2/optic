import { typeOf, fmt } from './lenses';
export const STATUS = {
  new: { label: 'قيد المراجعة', cls: 's-new' },
  available: { label: 'متوفر', cls: 's-ok' },
  baghdad: { label: 'غير متوفر: طلب بغداد', cls: 's-bag' },
  confirmed: { label: 'تم تثبيت طلب بغداد', cls: 's-conf' },
  cancelled: { label: 'ملغي', cls: 's-can' },
};
export const lineText = (o) =>
  `${typeOf(o.type)?.label || o.type} | ${o.eye === 'R' ? 'يمين' : 'يسار'} | SPH ${fmt(+o.sph)} | CYL ${fmt(+o.cyl)}${+o.add_pw ? ` | ADD ${fmt(+o.add_pw)}` : ''} | ×${o.qty}`;
export const groupBatches = (rows) => {
  const m = new Map();
  rows.forEach((r) => { if (!m.has(r.batch)) m.set(r.batch, []); m.get(r.batch).push(r); });
  return [...m.values()];
};
