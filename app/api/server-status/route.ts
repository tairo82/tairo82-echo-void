import { NextResponse } from "next/server";
import { getServerStatus } from "@/lib/minecraft/status";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Публичный статус Minecraft-сервера (реальный Server List Ping, кэш 30 с). */
export async function GET() {
  const ip = await getClientIp();
  const rl = rateLimit(`status:${ip}`, LIMITS.statusApi.limit, LIMITS.statusApi.windowMs);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  const status = await getServerStatus();
  return NextResponse.json(status, { headers: { "Cache-Control": "public, max-age=15, s-maxage=30" } });
}
