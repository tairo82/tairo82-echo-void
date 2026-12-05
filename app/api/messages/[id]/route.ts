import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { getConversationFor, loadMessages, markRead } from "@/features/messages/service";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/** Новые сообщения беседы после метки `after` (опрос из открытого чата). Только для участников. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rl = rateLimit(`dm-poll:${user.id}`, LIMITS.messagePoll.limit, LIMITS.messagePoll.windowMs);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const { id } = await ctx.params;
  const c = await getConversationFor(id, user.id);
  if (!c) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const afterRaw = new URL(req.url).searchParams.get("after");
  const after = afterRaw ? new Date(afterRaw) : undefined;
  if (after && Number.isNaN(after.getTime())) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const messages = await loadMessages(c.id, user.id, { after });
  if (messages.some((m) => !m.mine)) await markRead(c.id, user.id);
  return NextResponse.json({ messages, memberCount: c.members.length, title: c.title }, { headers: noStore });
}
