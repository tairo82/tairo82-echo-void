import "server-only";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { parseInviteCode } from "./discord-parse";

export { parseInviteCode };

/** Реальное количество участников по публичному API приглашений Discord (кэш 10 минут). */
export async function getDiscordMemberCounts(url: string | null | undefined) {
  const code = parseInviteCode(url);
  if (!code) return null;
  try {
    const res = await fetch(`https://discord.com/api/v10/invites/${code}?with_counts=true`, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { approximate_member_count?: number; approximate_presence_count?: number };
    if (typeof data.approximate_member_count !== "number") return null;
    return { total: data.approximate_member_count, online: data.approximate_presence_count ?? 0 };
  } catch {
    return null;
  }
}

/** Публикация анонса новости в Discord-канал через webhook (если настроен). */
export async function announceNewsToDiscord(news: { title: string; excerpt: string; slug: string }) {
  const hook = env.discordNewsWebhook;
  if (!hook || !/^https:\/\/(?:discord\.com|discordapp\.com)\/api\/webhooks\//.test(hook)) return false;
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{ title: news.title.slice(0, 250), description: news.excerpt.slice(0, 1000), url: `${env.appUrl}/news/${news.slug}`, color: 0x8b5cf6 }],
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (e) {
    logger.warn("discord.webhook.failed", { error: String(e) });
    return false;
  }
}
