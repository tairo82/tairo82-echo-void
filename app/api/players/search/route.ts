import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { searchPlayers } from "@/features/messages/service";

export const dynamic = "force-dynamic";

/** Поиск игроков по нику или имени — для приглашения в группу. Только для вошедших. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rl = rateLimit(`player-search:${user.id}`, LIMITS.messagePoll.limit, LIMITS.messagePoll.windowMs);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 40);
  const players = await searchPlayers(user.id, q);
  return NextResponse.json(
    { players: players.map((p) => ({ handle: p.handle, displayName: p.displayName, avatarUrl: p.avatarUrl, allowMessages: p.allowMessages })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
