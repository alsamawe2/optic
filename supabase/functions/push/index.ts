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

export async function handle(req: Request, env: Env, f: typeof fetch = fetch): Promise<Response> {
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return out({ error: 'POST only' }, 405);
  // السر المشترك مع القاعدة (app_config.push_secret → سر الدالة PUSH_SECRET). إذا مضبوط، أي استدعاء بدونه يُرفض.
  const secret = env.get('PUSH_SECRET');
  if (secret && req.headers.get('x-push-secret') !== secret) return out({ error: 'unauthorized' }, 401);
  let ids: number[] = [];
  try { ids = ((await req.json()).ids || []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 500); } catch { /* */ }
  if (!ids.length) return out({ sent: 0 });

  const url = env.get('SUPABASE_URL'), key = env.get('SUPABASE_SERVICE_ROLE_KEY'), raw = env.get('FCM_SERVICE_ACCOUNT');
  if (!url || !key || !raw) return out({ error: 'missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / FCM_SERVICE_ACCOUNT' }, 500);
  let sa: SA;
  try { sa = JSON.parse(raw); if (!sa.client_email || !sa.private_key || !sa.project_id) throw 0; } catch { return out({ error: 'FCM_SERVICE_ACCOUNT is not a service account JSON' }, 500); }
  let at: string;
  try { at = await accessToken(sa, f); } catch (e) { return out({ error: String(e) }, 502); }   // قبل الحجز: الإشعارات تبقى بدون pushed_at

  const H: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) H.Authorization = 'Bearer ' + key;   // المفتاح القديم (JWT) يحتاج Authorization
  const rest = (p: string, init: RequestInit = {}) => f(`${url}/rest/v1/${p}`, { ...init, headers: { ...H, ...(init.headers as Record<string, string> || {}) } });

  // حجز الإشعارات (فقط اللي ما انرسلت) — يمنع التكرار لو انستدعت الدالة مرتين
  const cr = await rest(`notices?id=in.(${ids.join(',')})&pushed_at=is.null&select=id,target,shop_id,title,body`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ pushed_at: new Date().toISOString() }) });
  if (!cr.ok) return out({ error: 'claim: ' + await cr.text() }, 502);
  const notes: Notice[] = await cr.json();

  let sent = 0, failed = 0, tokenCount = 0; const dead = new Set<string>(), errors = new Set<string>();   // errors: سبب فشل Firebase يظهر بنتيجة الدالة (net._http_response)
  for (const n of notes) {
    const q = n.target === 'admin' ? 'is_admin=eq.true' : n.target === 'shop' ? `shop_id=eq.${n.shop_id}` : 'is_admin=eq.false';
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
  return out({ notices: notes.length, sent, failed, removed: dead.size, tokens: tokenCount, ...(errors.size && { errors: [...errors].slice(0, 3) }), ...(secret ? {} : { warn: 'PUSH_SECRET not set: unprotected' }) });
}

declare const Deno: { serve(h: (r: Request) => Promise<Response>): void; env: Env } | undefined;
if (typeof Deno !== 'undefined') Deno.serve((r) => handle(r, Deno!.env));
