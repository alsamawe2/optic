// أنواع العدسات + نطاق الدرجات (عدّل الأرقام هنا فقط)
export const TYPES = [
  { key: 'photo_glass', label: 'فوتو زجاج' },
  { key: 'multi', label: 'ملتي' },
  { key: 'photo_multi', label: 'فوتو ملتي' },
  { key: 'blocks_blue', label: 'بلوكات أزرق', group: 'بلوكات' },
  { key: 'blocks_green', label: 'بلوكات أخضر', group: 'بلوكات' },
  { key: 'photo_blocks_blue', label: 'فوتو بلوكات أزرق', group: 'فوتو بلوكات' },
  { key: 'photo_blocks_green', label: 'فوتو بلوكات أخضر', group: 'فوتو بلوكات' },
  { key: 'bifocal', label: 'بايفوكل', hasAdd: true },
  { key: 'white_plastic', label: 'بلاستيك أبيض' },
];
export const RANGE = {
  sph: { min: -10, max: 6, step: 0.25 },
  cyl: { min: -4, max: 0, step: 0.25 },   // السلندر بالسالب
  add: { min: 1, max: 3.5, step: 0.25 },
};
export const steps = ({ min, max, step }) =>
  Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => +(min + i * step).toFixed(2));
export const fmt = (n) => (n > 0 ? '+' : '') + Number(n).toFixed(2);
export const typeOf = (k) => TYPES.find((t) => t.key === k);
export const valid = (v, r) => Number.isFinite(v) && v >= r.min && v <= r.max && Math.abs(v / r.step - Math.round(v / r.step)) < 1e-9;
export const normPhone = (s) => {
  let d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '964' + d.slice(1);
  return d;
};
