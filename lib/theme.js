// المظهر: auto (حسب الجهاز) | light | dark. يُحفظ بالجهاز، وسكربت صغير بـ layout يطبّقه قبل الرسم حتى ما يومض
export const getTheme = () => { try { const t = localStorage.getItem('theme'); return t === 'dark' || t === 'light' ? t : 'auto'; } catch { return 'auto'; } };
export const setTheme = (t) => {
  try { t === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', t); } catch {}
  const r = document.documentElement;
  t === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', t);
};
