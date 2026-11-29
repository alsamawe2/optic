export async function api(url, body, method) {
  const r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && d.error === 'auth') { location.href = '/'; throw new Error('auth'); }
  if (!r.ok) throw new Error(d.error || 'خطأ');
  return d;
}
