// أنواع العدسات + نطاق الدرجات (عدّل الأرقام هنا فقط)
export const TYPES = [
  { key: 'photo_glass', label: 'فوتو زجاج' },
  { key: 'multi', label: 'ملتي' },
  { key: 'photo_multi', label: 'فوتو ملتي' },
  { key: 'blocks_blue', label: 'بلوكات أزرق', group: 'بلوكات' },
  { key: 'blocks_green', label: 'بلوكات أخضر', group: 'بلوكات' },
  { key: 'photo_blocks_blue', label: 'فوتو بلوكات أزرق', group: 'فوتو بلوكات' },
  { key: 'photo_blocks_green', label: 'فوتو بلوكات أخضر', group: 'فوتو بلوكات' },
  { key: 'bifocal', label: 'بايفوكل', hasAdd: true, hasAxis: true },
  { key: 'freelux', label: 'فري لوكس', hasAdd: true, hasAxis: true },
  { key: 'white_plastic', label: 'بلاستيك أبيض' },
];
export const RANGE = {
  sph: { min: -20, max: 20, step: 0.25 },
  cyl: { min: -6, max: 6, step: 0.25 },   // السلندر بالموجب والسالب
  add: { min: 1, max: 3.5, step: 0.25 },
  axis: { min: 0, max: 180, step: 1 },    // محور السلندر (للبايفوكل وفري لوكس، فقط إذا CYL مو صفر)
};
export const steps = ({ min, max, step }) =>
  Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => +(min + i * step).toFixed(2));
export const fmt = (n) => (n > 0 ? '+' : '') + Number(n).toFixed(2);
// نص الدرجات من اليسار لليمين: SPH | CYL | AX | ADD | ×العدد
export const rxText = (o) => `SPH ${fmt(+o.sph)} | CYL ${fmt(+o.cyl)}${o.axis != null && o.axis !== '' ? ` | AX ${o.axis}` : ''}${+(o.add_pw ?? o.add) ? ` | ADD ${fmt(+(o.add_pw ?? o.add))}` : ''} | ×${o.qty}`;
// السطر المختصر للعرض: الدرجات من اليسار لليمين بينها / (SPH / CYL / AX° / ADD)
export const rxSlash = (o) => { const add = +(o.add_pw ?? o.add) || 0;
  return [fmt(+o.sph), fmt(+o.cyl), ...(o.axis != null && o.axis !== '' ? [`${o.axis}°`] : []), ...(add ? [fmt(add)] : [])].join(' / '); };
// تجميع حسب النوع بنفس الترتيب: [[type, rows], ...]
export const byType = (rows, of = (x) => x.type) => { const m = new Map(); rows.forEach((x) => { const k = of(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m]; };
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
  { key: 'bifocal', label: 'بايفوكل', en: 'Bifocal', desc: 'عدسة بنصفين (بعيد وقريب)، وتحتاج ADD والمحور', accent: '#ea580c', badge: 'ADD' },
  { key: 'freelux', label: 'فري لوكس', en: 'FreeLux', desc: 'عدسة متعددة البؤر (فري فورم)، وتحتاج ADD والمحور', accent: '#db2777', badge: 'FL' },
  { key: 'white_plastic', label: 'بلاستيك أبيض', en: 'White Plastic', desc: 'عدسة بلاستيك شفافة وخفيفة', accent: '#64748b', badge: '✦' },
];
export const tileOfType = (k) => TILES.find((t) => t.key === k || t.variants?.some((v) => v.key === k));
export const colorOfType = (k) => TILES.flatMap((t) => t.variants || []).find((v) => v.key === k)?.color;
