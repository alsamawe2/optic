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

// مربعات الأنواع بالشاشة الرئيسية. البلوكات وفوتو بلوكات: مربع واحد، واللون يُختار داخله (يتحول لمفتاح النوع بقاعدة البيانات)
export const TILES = [
  { key: 'photo_glass', label: 'فوتو زجاج', en: 'Photo Glass', desc: 'عدسة زجاج تغمق مع الشمس', accent: '#f59e0b', badge: '☀' },
  { key: 'multi', label: 'ملتي', en: 'Multifocal', desc: 'عدسة متعددة البؤر (تدرّج)', accent: '#0e7490', badge: '≋' },
  { key: 'photo_multi', label: 'فوتو ملتي', en: 'Photo Multi', desc: 'ملتي تغمق مع الشمس', accent: '#7c3aed', badge: '☀≋' },
  { key: 'blocks', label: 'بلوكات', en: 'Blue / Green Block', desc: 'حماية من الضوء الأزرق، اختر اللون', accent: '#2563eb', badge: 'dots',
    variants: [{ key: 'blocks_blue', label: 'أزرق', color: 'blue' }, { key: 'blocks_green', label: 'أخضر', color: 'green' }] },
  { key: 'photo_blocks', label: 'فوتو بلوكات', en: 'Photo Blocks', desc: 'بلوكات تغمق مع الشمس، اختر اللون', accent: '#16a34a', badge: '☀',
    variants: [{ key: 'photo_blocks_blue', label: 'أزرق', color: 'blue' }, { key: 'photo_blocks_green', label: 'أخضر', color: 'green' }] },
  { key: 'bifocal', label: 'بايفوكل', en: 'Bifocal', desc: 'عدسة بنصفين (بعيد وقريب) وتحتاج ADD', accent: '#ea580c', badge: 'ADD' },
  { key: 'white_plastic', label: 'بلاستيك أبيض', en: 'White Plastic', desc: 'عدسة بلاستيك شفافة وخفيفة', accent: '#64748b', badge: '✦' },
];
export const tileOfType = (k) => TILES.find((t) => t.key === k || t.variants?.some((v) => v.key === k));
export const colorOfType = (k) => TILES.flatMap((t) => t.variants || []).find((v) => v.key === k)?.color;
