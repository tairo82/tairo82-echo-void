/**
 * Ограничение частоты запросов: скользящее окно в памяти процесса.
 * Для нескольких инстансов замените хранилище на Redis (интерфейс тот же).
 */
type Bucket = { hits: number[] };
const store = new Map<string, Bucket>();
let lastSweep = Date.now();

export type RateLimitResult = { ok: boolean; retryAfterSec: number; remaining: number };

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  if (now - lastSweep > 60_000) sweep(now, windowMs);
  const bucket = store.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    const retryAfterSec = Math.ceil((windowMs - (now - bucket.hits[0]!)) / 1000);
    store.set(key, bucket);
    return { ok: false, retryAfterSec, remaining: 0 };
  }
  bucket.hits.push(now);
  store.set(key, bucket);
  return { ok: true, retryAfterSec: 0, remaining: limit - bucket.hits.length };
}

function sweep(now: number, windowMs: number) {
  lastSweep = now;
  for (const [k, b] of store) {
    if (!b.hits.some((t) => now - t < Math.max(windowMs, 3_600_000))) store.delete(k);
  }
}

export function resetRateLimits() {
  store.clear();
}

/** Предустановленные политики. */
export const LIMITS = {
  login: { limit: 8, windowMs: 15 * 60_000 },
  register: { limit: 5, windowMs: 60 * 60_000 },
  passwordReset: { limit: 5, windowMs: 60 * 60_000 },
  emailResend: { limit: 3, windowMs: 15 * 60_000 },
  linkCode: { limit: 6, windowMs: 60 * 60_000 },
  message: { limit: 20, windowMs: 60_000 },
  newConversation: { limit: 10, windowMs: 60 * 60_000 },
  messagePoll: { limit: 120, windowMs: 60_000 },
  upload: { limit: 40, windowMs: 10 * 60_000 },
  integration: { limit: 600, windowMs: 60_000 },
  statusApi: { limit: 60, windowMs: 60_000 },
} as const;

export function formatRetry(sec: number) {
  if (sec < 60) return `${sec} сек.`;
  return `${Math.ceil(sec / 60)} мин.`;
}
