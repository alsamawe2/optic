// أنواع المنتجات بترتيب العرض + نطاق الدرجات (عدّل هنا، ونفس المفاتيح بـ supabase/schema.sql)
// kind: بدون = عدسة طبية (SPH/CYL). contact = عدسة لاصقة (SPH فقط). item = مستلزمات (عدد فقط، والمفتاح يبدي بـ ac_). ready = نظارة جاهزة (ac_rg_): عدد + SPH اختياري
export const TYPES = [
  { key: 'multi', label: 'ملتي' },
  { key: 'photo_multi', label: 'فوتو ملتي' },
  { key: 'blocks_green', label: 'بلوكات أخضر', group: 'بلوكات' },
  { key: 'blocks_blue', label: 'بلوكات أزرق', group: 'بلوكات' },
  { key: 'photo_blocks_green', label: 'فوتو بلوكات أخضر', group: 'فوتو بلوكات' },
  { key: 'photo_blocks_blue', label: 'فوتو بلوكات أزرق', group: 'فوتو بلوكات' },
  { key: 'white_plastic', label: 'بلاستيك أبيض' },
  { key: 'white_glass', label: 'زجاج أبيض', hasAxis: true },
  { key: 'photo_glass', label: 'فوتو زجاج' },
  { key: 'blue_rise', label: 'بلورايز', hasAxis: true },
  { key: 'photo_brown', label: 'فوتو براون', hasAxis: true },
  { key: 'polycarbonate', label: 'بولي كاربون', hasAxis: true },
  { key: 'bifocal', label: 'بايفوكل', hasAdd: true, hasAxis: true },
  { key: 'freelux', label: 'فري لوكس', hasAdd: true, hasAxis: true },
  { key: 'cl_silver', label: 'Silver', kind: 'contact' },
  { key: 'cl_neo_cosmo', label: 'Neo Cosmo', kind: 'contact' },
  { key: 'cl_freshlook', label: 'FreshLook', kind: 'contact' },
  { key: 'ac_rg_blocks', label: 'نظارة جاهزة بلوكات', kind: 'ready' },
  { key: 'ac_rg_filter', label: 'نظارة جاهزة فلتر', kind: 'ready' },
  { key: 'ac_rg_jangal', label: 'نظارة جاهزة جنگال', kind: 'ready' },
  { key: 'ac_spray', label: 'بخاخ تنظيف عدسات', kind: 'item' },
  { key: 'ac_solution', label: 'محلول سائل', kind: 'item' },
  { key: 'ac_cloth', label: 'قماش', kind: 'item' },
  { key: 'ac_leather_case', label: 'أغلفة جلد', kind: 'item' },
  { key: 'ac_plastic_box', label: 'علب بلاستيك', kind: 'item' },
  { key: 'ac_chain', label: 'زنجيل', kind: 'item' },
  { key: 'ac_cord', label: 'قيطان', kind: 'item' },
  { key: 'ac_kids_strap', label: 'لاستيك طفل', kind: 'item' },
];
export const RANGE = {
  sph: { min: -20, max: 20, step: 0.25 },
  cyl: { min: -6, max: 6, step: 0.25 },   // السلندر بالموجب والسالب
  add: { min: 1, max: 3.5, step: 0.25 },
  axis: { min: 0, max: 180, step: 1 },    // محور السلندر (للأنواع اللي بيها hasAxis، فقط إذا CYL مو صفر)
};
export const steps = ({ min, max, step }) =>
  Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => +(min + i * step).toFixed(2));
export const fmt = (n) => (n > 0 ? '+' : '') + Number(n).toFixed(2);
// نص الدرجات من اليسار لليمين: SPH | CYL | AX | ADD | ×العدد
export const rxText = (o) => { const k = kindOf(o.type); if (k === 'item') return `×${o.qty}`; if (k === 'ready') return `${+o.sph ? `SPH ${fmt(+o.sph)} | ` : ''}×${o.qty}`; if (k === 'contact') return `SPH ${fmt(+o.sph)}${o.color ? ` | ${o.color}` : ''} | ×${o.qty}`;
  return `SPH ${fmt(+o.sph)} | CYL ${fmt(+o.cyl)}${o.axis != null && o.axis !== '' ? ` | AX ${o.axis}` : ''}${+(o.add_pw ?? o.add) ? ` | ADD ${fmt(+(o.add_pw ?? o.add))}` : ''} | ×${o.qty}`; };
// السطر المختصر للعرض (الدرجات من اليسار لليمين بينها /):
// - عدسة مركّبة (SPH و CYL كلاهما ≠ 0): أرقام فقط بالترتيب  SPH / CYL / AX° / ADD
// - إذا واحد منهم صفر: ما نكتب الصفر، نكتب الرقم اللي مو صفر وبعده رمزه (+0.25 SPH أو +0.25 CYL)، وبقية القيم برموزها. المستلزمات: بدون درجات
export const rxSlash = (o) => {
  if (kindOf(o.type) === 'item' || (kindOf(o.type) === 'ready' && !+o.sph)) return '';
  const sph = +o.sph || 0, cyl = +o.cyl || 0, add = +(o.add_pw ?? o.add) || 0, ax = o.axis != null && o.axis !== '' ? o.axis : null;
  if (sph !== 0 && cyl !== 0) return [fmt(sph), fmt(cyl), ...(ax != null ? [`${ax}°`] : []), ...(add ? [fmt(add)] : [])].join(' / ');
  return [...(sph !== 0 || cyl === 0 ? [`${fmt(sph)} SPH`] : []), ...(cyl !== 0 ? [`${fmt(cyl)} CYL`] : []), ...(ax != null ? [`${ax}° AX`] : []), ...(add ? [`${fmt(add)} ADD`] : [])].join(' / ');
};
// تجميع حسب النوع بترتيب العرض (TYPES): [[type, rows], ...]
const rank = (k) => { const i = TYPES.findIndex((t) => t.key === k); return i < 0 ? 999 : i; };
export const byType = (rows, of = (x) => x.type) => { const m = new Map(); rows.forEach((x) => { const k = of(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m].sort((a, b) => rank(a[0]) - rank(b[0])); };
export const typeOf = (k) => TYPES.find((t) => t.key === k);
export const kindOf = (k) => typeOf(k)?.kind || 'lens';
// «5 عدسة · 2 قطعة»: المستلزمات تنعد لحالها. n = شنو نجمع (العدد، أو 1 لعد السطور)
export const countText = (rows, n = (o) => o.qty) => {
  let l = 0, i = 0; rows.forEach((o) => { if (['item', 'ready'].includes(kindOf(o.type))) i += n(o); else l += n(o); });
  return [l || !i ? `${l} عدسة` : '', i ? `${i} قطعة` : ''].filter(Boolean).join(' · ');
};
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
export const SECTIONS = [['lens', 'العدسات الطبية'], ['contact', 'العدسات اللاصقة'], ['ready', 'نظارات جاهزة'], ['item', 'المستلزمات']];
export const TILES = [
  { key: 'multi', label: 'ملتي', en: 'Multifocal', desc: 'عدسة متعددة البؤر (تدرّج)', accent: '#0e7490', badge: '≋' },
  { key: 'photo_multi', label: 'فوتو ملتي', en: 'Photo Multi', desc: 'ملتي تغمق مع الشمس', accent: '#7c3aed', badge: '☀≋' },
  { key: 'blocks', label: 'بلوكات', en: 'Green / Blue Block', desc: 'حماية من الضوء الأزرق، اختر اللون', accent: '#2563eb', badge: 'dots',
    variants: [{ key: 'blocks_green', label: 'أخضر', color: 'green' }, { key: 'blocks_blue', label: 'أزرق', color: 'blue' }] },
  { key: 'photo_blocks', label: 'فوتو بلوكات', en: 'Photo Blocks', desc: 'بلوكات تغمق مع الشمس، اختر اللون', accent: '#16a34a', badge: '☀',
    variants: [{ key: 'photo_blocks_green', label: 'أخضر', color: 'green' }, { key: 'photo_blocks_blue', label: 'أزرق', color: 'blue' }] },
  { key: 'white_plastic', label: 'بلاستيك أبيض', en: 'White Plastic', desc: 'عدسة بلاستيك شفافة وخفيفة', accent: '#64748b', badge: '✦' },
  { key: 'white_glass', label: 'زجاج أبيض', en: 'White Glass', desc: 'عدسة زجاج شفافة', accent: '#0891b2', badge: '◇' },
  { key: 'photo_glass', label: 'فوتو زجاج', en: 'Photo Glass', desc: 'عدسة زجاج تغمق مع الشمس', accent: '#f59e0b', badge: '☀' },
  { key: 'blue_rise', label: 'بلورايز', en: 'Blue Rise', desc: 'عدسة بلورايز', accent: '#1d4ed8', badge: 'BR' },
  { key: 'photo_brown', label: 'فوتو براون', en: 'Photo Brown', desc: 'عدسة فوتو بلون بني', accent: '#92400e', badge: '☀' },
  { key: 'polycarbonate', label: 'بولي كاربون', en: 'Polycarbonate', desc: 'عدسة خفيفة ومقاومة للكسر', accent: '#0f766e', badge: '⬡' },
  { key: 'bifocal', label: 'بايفوكل', en: 'Bifocal', desc: 'عدسة بنصفين (بعيد وقريب)، وتحتاج ADD والمحور', accent: '#ea580c', badge: 'ADD' },
  { key: 'freelux', label: 'فري لوكس', en: 'FreeLux', desc: 'عدسة متعددة البؤر (فري فورم)، وتحتاج ADD والمحور', accent: '#db2777', badge: 'FL' },
  { key: 'cl_silver', label: 'Silver', en: 'Contact Lens', desc: 'عدسة لاصقة', accent: '#64748b', badge: 'CL' },
  { key: 'cl_neo_cosmo', label: 'Neo Cosmo', en: 'Contact Lens', desc: 'عدسة لاصقة', accent: '#7c3aed', badge: 'CL' },
  { key: 'cl_freshlook', label: 'FreshLook', en: 'Contact Lens', desc: 'عدسة لاصقة', accent: '#059669', badge: 'CL' },
  { key: 'ac_rg_blocks', label: 'بلوكات', en: 'Ready · Blue Block', desc: 'نظارة جاهزة بلوكات. إذا بيها درجة اختر SPH', accent: '#2563eb' },
  { key: 'ac_rg_filter', label: 'فلتر', en: 'Ready · Filter', desc: 'نظارة جاهزة فلتر. إذا بيها درجة اختر SPH', accent: '#d97706' },
  { key: 'ac_rg_jangal', label: 'جاهز جنگال', en: 'Ready · Jangal', desc: 'نظارة جاهزة جنگال. إذا بيها درجة اختر SPH', accent: '#7c3aed' },
  { key: 'ac_spray', label: 'بخاخ تنظيف عدسات', en: 'Cleaning Spray', desc: 'بخاخ لتنظيف العدسات', accent: '#0284c7' },
  { key: 'ac_solution', label: 'محلول سائل', en: 'Solution', desc: 'محلول سائل', accent: '#0d9488' },
  { key: 'ac_cloth', label: 'قماش', en: 'Cloth', desc: 'قماش تنظيف', accent: '#db2777' },
  { key: 'ac_leather_case', label: 'أغلفة جلد', en: 'Leather Case', desc: 'غلاف جلد للنظارة', accent: '#92400e' },
  { key: 'ac_plastic_box', label: 'علب بلاستيك', en: 'Plastic Box', desc: 'علبة بلاستيك للنظارة', accent: '#475569' },
  { key: 'ac_chain', label: 'زنجيل', en: 'Glasses Chain', desc: 'زنجيل للنظارة. اكتب اللون بالملاحظة', accent: '#ca8a04' },
  { key: 'ac_cord', label: 'قيطان', en: 'Glasses Cord', desc: 'قيطان للنظارة', accent: '#1f2937' },
  { key: 'ac_kids_strap', label: 'لاستيك طفل', en: 'Kids Strap', desc: 'لاستيك نظارة للأطفال. اكتب اللون بالملاحظة', accent: '#7c3aed' },
];
// ألوان العدسات اللاصقة: [الاسم اللي ينحفظ بالطلب، الصورة بـ public/colors]. لإضافة لون: صورة + سطر هنا (بدون SQL)
export const COLORS = [['أزرق', 'blue'], ['بني', 'brown'], ['أسود', 'black'], ['رصاصي', 'gray'], ['رصاصي عسلي', 'hazel'], ['بنفسجي', 'violet']];
export const colorImg = (name) => COLORS.find(([n]) => n === name)?.[1];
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
  if (!Number.isInteger(n) || n < 1) return 'العدد لازم يكون 1 أو أكثر';
  if (n > 999) return 'أكبر عدد مسموح 999';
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
// يرتّب الأنواع بترتيب العرض (TYPES)، والعدسات داخل كل نوع بـ lensCmp
export const sortLenses = (rows) => {
  return [...rows].sort((a, b) => rank(a.type) - rank(b.type) || lensCmp(a, b));
};
