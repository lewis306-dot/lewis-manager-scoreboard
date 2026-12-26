import { timingSafeEqual } from 'node:crypto';
// Trimmed compare (Dec 26, 2026 fix): stray whitespace around a stored token must never cause a 401.
export function same(a, b) {
  if (!a || !b) return false;
  const x = Buffer.from(String(a).trim()), y = Buffer.from(String(b).trim());
  return x.length === y.length && timingSafeEqual(x, y);
}
export const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra } });
