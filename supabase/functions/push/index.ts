// دالة push: تستلم أرقام الإشعارات الجديدة من قاعدة البيانات (trigger notices_push عبر pg_net)
// وترسلها لأجهزة أندرويد عبر Firebase Cloud Messaging (HTTP v1).
// الأسرار (Supabase → Edge Functions → Secrets):
//   FCM_SERVICE_ACCOUNT = محتوى ملف JSON لحساب الخدمة من Firebase (كامل)
// SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY موجودة تلقائياً.
// النشر بدون التحقق من JWT (يستدعيها trigger القاعدة): كل إشعار يُحجز مرة وحدة (pushed_at)،
// فأي استدعاء إضافي ما يرسل شي مكرر.

type Notice = { id: number; target: 'admin' | 'shop' | 'all'; shop_id: string | null; title: string; body: string | null };
type Env = { get(k: string): string | undefined };
type SA = { client_email: string; private_key: string; project_id: string; token_uri?: string };

const OPEN = { admin: 'orders', shop: 'mine', all: 'notices' } as const;   // التبويب اللي ينفتح عند الضغط
const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === 'string' ? enc.encode(b) : new Uint8Array(b);
  let s = ''; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cached: { token: string; exp: number; email: string } | null = null;
// توكن OAuth لـ Firebase من حساب الخدمة (JWT موقّع RS256)
export async function accessToken(sa: SA, f: typeof fetch = fetch): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.email === sa.client_email && cached.exp - 60 > now) return cached.token;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const unsigned = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' +
    b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud, iat: now, exp: now + 3600 }));
  const jwt = unsigned + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned)));
  const r = await f(aud, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error('oauth: ' + JSON.stringify(j));
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600), email: sa.client_email };
  return j.access_token;
}

// ===== Web Push (آيفون والمتصفحات): تشفير aes128gcm (RFC 8291) وتوقيع VAPID (RFC 8292) =====
type Sub = { endpoint: string; p256dh: string; auth: string };
type Vapid = { pub: string; priv: string };
const SITE = 'https://alsamawe2.github.io/optic/';   // جهة الاتصال بتوقيع VAPID (شرط Apple)
const HOST = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const unb = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, DSA = { name: 'ECDSA', namedCurve: 'P-256' };
export async function newVapid(): Promise<Vapid> {
  const k = await crypto.subtle.generateKey(DSA, true, ['sign', 'verify']) as CryptoKeyPair;
  return { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), priv: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)) };
}
async function vapidAuth(endpoint: string, v: Vapid): Promise<string> {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(v.priv), DSA, false, ['sign']);
  const t = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE }));
  return `vapid t=${t}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t)))}, k=${v.pub}`;
}
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
export async function encrypt(s: Sub, text: string): Promise<Uint8Array> {
  const ua = unb(s.p256dh), me = await crypto.subtle.generateKey(EC, true, ['deriveBits']) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const dh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(unb(s.auth), dh, cat(enc.encode('WebPush: info\0'), ua, pub), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, body);   // رأس: salt | حجم السجل 4096 | طول المفتاح | المفتاح
}

export async function handle(req: Request, env: Env, f: typeof fetch = fetch): Promise<Response> {
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return out({ error: 'POST only' }, 405);
  // السر المشترك مع القاعدة (app_config.push_secret → سر الدالة PUSH_SECRET). إذا مضبوط، أي استدعاء بدونه يُرفض.
  const secret = env.get('PUSH_SECRET');
  if (secret && req.headers.get('x-push-secret') !== secret) return out({ error: 'unauthorized' }, 401);
  let ids: number[] = [];
  let init = false;
  try { const j = await req.json(); init = j.init === true; ids = (j.ids || []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 500); } catch { /* */ }

  const url = env.get('SUPABASE_URL'), key = env.get('SUPABASE_SERVICE_ROLE_KEY'), raw = env.get('FCM_SERVICE_ACCOUNT');
  if (!url || !key) return out({ error: 'missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY' }, 500);
  const H: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) H.Authorization = 'Bearer ' + key;   // المفتاح القديم (JWT) يحتاج Authorization
  const rest = (p: string, init: RequestInit = {}) => f(`${url}/rest/v1/${p}`, { ...init, headers: { ...H, ...(init.headers as Record<string, string> || {}) } });
  // مفتاح VAPID: يتولّد مرة وحدة وينحفظ بالقاعدة. null = schema.sql الجديد بعده ما انشغل
  const getVapid = async (): Promise<Vapid | null> => {
    const read = async () => { const r = await rest('vapid?select=pub,priv'); return r.ok ? (await r.json())[0] as Vapid | undefined : null; };
    const v = await read(); if (v !== undefined) return v;
    await rest('vapid?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, ...await newVapid() }) });
    return await read() ?? null;   // نقرأ المحفوظ فعلاً (إذا تولّد مرتين بنفس اللحظة يفوز الأول)
  };
  if (init) return out({ vapid: !!(await getVapid()) });
  if (!ids.length) return out({ sent: 0 });
  if (!raw) return out({ error: 'missing FCM_SERVICE_ACCOUNT' }, 500);
  let sa: SA;
  try { sa = JSON.parse(raw); if (!sa.client_email || !sa.private_key || !sa.project_id) throw 0; } catch { return out({ error: 'FCM_SERVICE_ACCOUNT is not a service account JSON' }, 500); }
  let at: string;
  try { at = await accessToken(sa, f); } catch (e) { return out({ error: String(e) }, 502); }   // قبل الحجز: الإشعارات تبقى بدون pushed_at

  // حجز الإشعارات (فقط اللي ما انرسلت) — يمنع التكرار لو انستدعت الدالة مرتين
  const cr = await rest(`notices?id=in.(${ids.join(',')})&pushed_at=is.null&select=id,target,shop_id,title,body`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ pushed_at: new Date().toISOString() }) });
  if (!cr.ok) return out({ error: 'claim: ' + await cr.text() }, 502);
  const notes: Notice[] = await cr.json();

  const vapid = notes.length ? await getVapid().catch(() => null) : null; let web = 0;
  let sent = 0, failed = 0, tokenCount = 0; const dead = new Set<string>(), errors = new Set<string>();   // errors: سبب فشل Firebase يظهر بنتيجة الدالة (net._http_response)
  for (const n of notes) {
    const q = n.target === 'admin' ? 'is_admin=eq.true' : n.target === 'shop' ? `shop_id=eq.${n.shop_id}` : 'is_admin=eq.false';
    if (vapid) {   // آيفون والمتصفحات
      const wr = await rest(`web_push?${q}&select=endpoint,p256dh,auth`), subs: Sub[] = wr.ok ? await wr.json() : [];
      const open = OPEN[n.target], page = n.target === 'admin' ? 'admin/' : `orders/?open=${open}`;
      const text = JSON.stringify({ id: n.id, title: n.title, body: (n.body || '').slice(0, 500), open, page });
      for (let i = 0; i < subs.length; i += 50) await Promise.all(subs.slice(i, i + 50).map(async (s) => {
        try {
          if (!HOST.test(new URL(s.endpoint).hostname)) return;
          const r = await f(s.endpoint, { method: 'POST', redirect: 'manual', headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapidAuth(s.endpoint, vapid) }, body: await encrypt(s, text) });
          if (r.ok) { web++; return; }
          failed++; errors.add(`web ${r.status} ${(await r.text()).slice(0, 120)}`);
          if (r.status === 404 || r.status === 410) await rest(`web_push?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });   // انحذف التطبيق أو انلغى الإذن
        } catch (e) { failed++; errors.add('web ' + String(e).slice(0, 120)); }
      }));
    }
    let tr = await rest(`push_tokens?${q}&select=token,tone`);
    if (tr.status === 400) tr = await rest(`push_tokens?${q}&select=token`);   // SQL قديم بدون عمود tone
    if (!tr.ok) { failed++; errors.add('tokens: ' + (await tr.text()).slice(0, 150)); continue; }
    const devices: { token: string; tone?: number }[] = await tr.json();
    tokenCount += devices.length;
    for (let i = 0; i < devices.length; i += 50) {
      await Promise.all(devices.slice(i, i + 50).map(async ({ token, tone }) => {
        const r = await f(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: { token,
            notification: { title: n.title, body: (n.body || '').slice(0, 500) },
            data: { id: String(n.id), open: OPEN[n.target] },
            android: { priority: 'HIGH', notification: { channel_id: tone ? `orders_t${tone}` : 'orders', sound: 'default', tag: 'n' + n.id } } } }),
        }).catch(() => null);
        if (r?.ok) { sent++; return; }
        failed++;
        const e = r ? await r.json().catch(() => ({})) : {};
        const code = JSON.stringify(e?.error?.details || '') + (e?.error?.message || '');
        errors.add(`${r?.status ?? 'network'} ${e?.error?.status || ''} ${(e?.error?.message || '').slice(0, 160)}`.trim());
        if (r && (r.status === 404 || /UNREGISTERED|registration token/i.test(code))) dead.add(token);   // جهاز حذف التطبيق
      }));
    }
  }
  if (dead.size) await rest(`push_tokens?token=in.(${[...dead].map((t) => `"${encodeURIComponent(t.replace(/[^A-Za-z0-9:_.-]/g, ''))}"`).join(',')})`, { method: 'DELETE' });
  return out({ notices: notes.length, sent, web, failed, removed: dead.size, tokens: tokenCount, ...(errors.size && { errors: [...errors].slice(0, 3) }), ...(secret ? {} : { warn: 'PUSH_SECRET not set: unprotected' }) });
}

declare const Deno: { serve(h: (r: Request) => Promise<Response>): void; env: Env } | undefined;
if (typeof Deno !== 'undefined') Deno.serve((r) => handle(r, Deno!.env));
