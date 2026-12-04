import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { hmacSha256, safeEqual } from "@/lib/auth/crypto";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

const MAX_SKEW_SEC = 300;

/**
 * Проверка подписанного запроса от игрового сервера.
 * Заголовки: X-EV-Timestamp (unix сек), X-EV-Nonce (уникальная строка), X-EV-Signature (hex HMAC-SHA256)
 * Подпись = HMAC(secret, `${timestamp}.${nonce}.${rawBody}`)
 */
export async function verifyMinecraftRequest(req: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const secret = env.minecraftSecret;
  if (!secret) {
    return { ok: false, response: NextResponse.json({ error: "integration_disabled" }, { status: 503 }) };
  }
  const rl = rateLimit("integration:minecraft", LIMITS.integration.limit, LIMITS.integration.windowMs);
  if (!rl.ok) return { ok: false, response: NextResponse.json({ error: "rate_limited" }, { status: 429 }) };

  const ts = req.headers.get("x-ev-timestamp") || "";
  const nonce = req.headers.get("x-ev-nonce") || "";
  const sig = req.headers.get("x-ev-signature") || "";
  const raw = await req.text();
  if (raw.length > 256 * 1024) return { ok: false, response: NextResponse.json({ error: "too_large" }, { status: 413 }) };

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > MAX_SKEW_SEC || !/^[A-Za-z0-9_-]{16,128}$/.test(nonce)) {
    return { ok: false, response: NextResponse.json({ error: "bad_request" }, { status: 401 }) };
  }
  const expected = hmacSha256(secret, `${ts}.${nonce}.${raw}`);
  if (!safeEqual(expected, sig.toLowerCase())) {
    return { ok: false, response: NextResponse.json({ error: "bad_signature" }, { status: 401 }) };
  }
  try {
    await db.integrationNonce.create({ data: { nonce } });
  } catch {
    return { ok: false, response: NextResponse.json({ error: "replay" }, { status: 409 }) };
  }
  // периодическая чистка старых nonce
  if (Math.random() < 0.02) {
    await db.integrationNonce.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } } });
  }
  try {
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    return { ok: false, response: NextResponse.json({ error: "invalid_json" }, { status: 400 }) };
  }
}
