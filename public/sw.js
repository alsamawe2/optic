// كاش للملفات الثابتة فقط؛ طلبات Supabase دائماً من الشبكة
const C = 'optic-v3', MAX = 120;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('optic-') && k !== C) await caches.delete(k);   // نظّف كاش النسخ القديمة
  await clients.claim();
})()));
const save = async (q, r) => {   // الردود السليمة فقط (مو 404/500 ولا المقاطع الجزئية)، وبحد أقصى حتى ما يكبر الكاش بلا نهاية
  const x = await caches.open(C); await x.put(q, r);
  const ks = await x.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - MAX))) await x.delete(k);
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  const net = async () => { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(save(e.request, r.clone()).catch(() => {})); return r; };
  if (u.pathname.includes('/_next/static/')) {   // أسماء هذه الملفات تتغير مع كل نسخة: الكاش أولاً (أسرع وأقل استهلاك)
    e.respondWith(caches.match(e.request).then((c) => c || net())); return;
  }
  e.respondWith(net().catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});

// ===== إشعارات الويب (آيفون والمتصفحات) =====
const pages = () => clients.matchAll({ type: 'window', includeUncontrolled: true });
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(Promise.all([   // لازم يظهر إشعار دائماً، وإلا Safari يلغي الاشتراك
    self.registration.showNotification(d.title || 'أنس للبصريات', { body: d.body || '', tag: 'n' + (d.id || ''), lang: 'ar', dir: 'rtl', icon: self.registration.scope + 'icons/icon-192.png', data: { open: d.open, page: d.page || 'orders/' } }),
    pages().then((ws) => ws.forEach((w) => w.postMessage({ type: 'push-received' }))),
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const { open, page } = e.notification.data || {}, dir = self.registration.scope + String(page || 'orders/').split('?')[0];
  e.waitUntil(pages().then((ws) => {
    const w = ws.find((x) => (x.url.split('?')[0].replace(/\/?$/, '/')) === dir);
    if (w) { w.postMessage({ type: 'push-open', open }); return w.focus(); }
    return clients.openWindow(self.registration.scope + (page || 'orders/'));
  }));
});
