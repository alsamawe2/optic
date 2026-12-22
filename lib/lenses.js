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
// السطر المختصر للعرض (الدرجات من اليسار لليمين بينها /):
// - عدسة مركّبة (SPH و CYL كلاهما ≠ 0): أرقام فقط بالترتيب  SPH / CYL / AX° / ADD
// - إذا واحد منهم صفر: ما نكتب الصفر، نكتب الرقم اللي مو صفر مع رمزه (SPH +0.25 أو CYL +0.25)، وبقية القيم برموزها
export const rxSlash = (o) => {
  const sph = +o.sph || 0, cyl = +o.cyl || 0, add = +(o.add_pw ?? o.add) || 0, ax = o.axis != null && o.axis !== '' ? o.axis : null;
  if (sph !== 0 && cyl !== 0) return [fmt(sph), fmt(cyl), ...(ax != null ? [`${ax}°`] : []), ...(add ? [fmt(add)] : [])].join(' / ');
  return [...(sph !== 0 || cyl === 0 ? [`SPH ${fmt(sph)}`] : []), ...(cyl !== 0 ? [`CYL ${fmt(cyl)}`] : []), ...(ax != null ? [`AX ${ax}°`] : []), ...(add ? [`ADD ${fmt(add)}`] : [])].join(' / ');
};
// تجميع حسب النوع بنفس الترتيب: [[type, rows], ...]
export const byType = (rows, of = (x) => x.type) => { const m = new Map(); rows.forEach((x) => { const k = of(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m]; };
export const typeOf = (k) => TYPES.find((t) => t.key === k);
export const valid = (v, r) => Number.isFinite(v) && v >= r.min && v <= r.max && Math.abs(v / r.step - Math.round(v / r.step)) < 1e-9;
export const normPhone = (s) => {
  let d = latin(s).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '964' + d.slice(1);
  if (d.startsWith('9640')) d = '964' + d.slice(4);   // 964 0770...
  if (/^7\d{9}$/.test(d)) d = '964' + d;               // 770... بدون الصفر
  return d;
};
// أرقام للبحث: يقبل العربية والهندية، و 077.. يطابق 96477..
export const digitsOf = (q) => latin(q).replace(/\D/g, '').replace(/^0+/, '');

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

// قوائم الدرجات (مشتركة بين صفحة الطلب ونافذة تعديل الطلب)
export const SPH = steps(RANGE.sph), CYL = steps(RANGE.cyl), ADD = steps(RANGE.add);

// ===== عدد العدسات =====
// الحقل يُكتب كنص حتى يقدر المستخدم يمسحه ويكتب بحرية (بدون ما يرجع لـ 1 لحاله).
// الفحص (1..999) يصير فقط عند الإضافة/الحفظ.
const DIG = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
export const latin = (v) => String(v ?? '').replace(/[٠-٩۰-۹]/g, (c) => DIG[c]);
export const normDigits = (v) => latin(v).replace(/\D/g, '').slice(0, 3);   // أرقام عربية/هندية → لاتينية، ويحذف أي شي غير الأرقام
// إذا تركه فارغ (تجاهل الرقم) يُحسب 1. غير هيج: لازم 1..999
export const qtyVal = (v) => (String(v ?? '').trim() === '' ? 1 : parseInt(v, 10));
export const qtyErr = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  const n = parseInt(s, 10);
  if (!Number.isInteger(n) || n < 1) return 'عدد العدسات لازم يكون 1 أو أكثر';
  if (n > 999) return 'أكبر عدد مسموح 999 عدسة';
  return '';
};

// ===== ترتيب العدسات للإدارة (تصاعدي: من الأقل إلى الأعلى) =====
// الأولوية: 1) سفير فقط (CYL = 0)  2) سلندر فقط (SPH = 0)  3) مركّب (SPH و CYL كلاهما ≠ 0)
// داخل المجموعة: الأقل أولاً (-6 قبل -1 قبل 0 قبل +2). السفير: بحسب SPH. السلندر: بحسب CYL.
// المركّب: بحسب SPH ثم CYL. بعدها ADD ثم المحور ثم الرقم (ترتيب ثابت).
// القيم الفارغة أو غير الرقمية تُعامل كصفر. السالب يُقارن رقمياً (مو كنص).
const nz = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const lensKind = (o) => (nz(o.cyl) === 0 ? 0 : nz(o.sph) === 0 ? 1 : 2);
export const lensCmp = (a, b) => {
  const ka = lensKind(a), kb = lensKind(b);
  if (ka !== kb) return ka - kb;
  if (ka === 1) return nz(a.cyl) - nz(b.cyl) || nz(a.add_pw ?? a.add) - nz(b.add_pw ?? b.add) || nz(a.id) - nz(b.id);
  return nz(a.sph) - nz(b.sph) || nz(a.cyl) - nz(b.cyl) || nz(a.add_pw ?? a.add) - nz(b.add_pw ?? b.add) || nz(a.axis) - nz(b.axis) || nz(a.id) - nz(b.id);
};
// يرتّب مع الحفاظ على ترتيب الأنواع (أول ظهور لكل نوع)، والعدسات داخل كل نوع بـ lensCmp
export const sortLenses = (rows) => {
  const order = new Map(); rows.forEach((o) => { if (!order.has(o.type)) order.set(o.type, order.size); });
  return [...rows].sort((a, b) => order.get(a.type) - order.get(b.type) || lensCmp(a, b));
};
