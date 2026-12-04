import { NextResponse } from "next/server";
import { verifyMinecraftRequest } from "@/lib/integrations/minecraft-auth";
import { handlers } from "@/features/integrations/minecraft";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Точка входа для плагина игрового сервера. Все запросы подписываются HMAC-SHA256. */
export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  const handler = Object.prototype.hasOwnProperty.call(handlers, action) ? handlers[action] : undefined;
  if (!handler) return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 404 });
  const v = await verifyMinecraftRequest(req);
  if (!v.ok) return v.response;
  try {
    const r = await handler(v.body);
    return NextResponse.json(r.body, { status: r.status });
  } catch (e) {
    logger.error("integration.minecraft.error", { action, error: String(e) });
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
