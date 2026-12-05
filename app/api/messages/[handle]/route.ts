import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { findPeerByHandle, getConversation, loadMessages, markRead } from "@/features/messages/service";

export const dynamic = "force-dynamic";

/** Новые сообщения диалога после метки времени `after` (опрос из открытого чата). */
export async function GET(req: Request, ctx: { params: Promise<{ handle: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rl = rateLimit(`dm-poll:${user.id}`, LIMITS.messagePoll.limit, LIMITS.messagePoll.windowMs);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const { handle } = await ctx.params;
  const peer = await findPeerByHandle(handle);
  if (!peer) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const afterRaw = new URL(req.url).searchParams.get("after");
  const after = afterRaw ? new Date(afterRaw) : undefined;
  if (after && Number.isNaN(after.getTime())) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const conversation = await getConversation(user.id, peer.id);
  if (!conversation) return NextResponse.json({ messages: [] }, { headers: { "Cache-Control": "no-store" } });

  const messages = await loadMessages(conversation.id, user.id, { after });
  if (messages.some((m) => !m.mine)) await markRead(conversation, user.id);
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}
