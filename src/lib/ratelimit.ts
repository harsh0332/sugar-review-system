import crypto from 'crypto';

// Tiny in-memory rate limiter. Fine for a single instance / low volume.
// For production multi-instance, swap for Upstash Redis (see ROADMAP > Security).
const hits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, max = 8, windowMs = 60_000): boolean {
  const now = Date.now();
  const rec = hits.get(key);
  if (!rec || now > rec.resetAt) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (rec.count >= max) return false;
  rec.count += 1;
  return true;
}

// Hash IP with a daily-rotating salt so we get spam signals without storing PII.
export function hashIp(ip: string): string {
  const daySalt = new Date().toISOString().slice(0, 10);
  return crypto
    .createHash('sha256')
    .update(ip + (process.env.IP_SALT ?? '') + daySalt)
    .digest('hex')
    .slice(0, 32);
}

export function getIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}
