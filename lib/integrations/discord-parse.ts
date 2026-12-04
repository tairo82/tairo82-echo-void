/** Код приглашения из ссылки discord.gg/XXX или discord.com/invite/XXX */
export function parseInviteCode(url: string | null | undefined) {
  if (!url) return null;
  const m = url.match(/^https:\/\/(?:www\.)?(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/([A-Za-z0-9-]{2,32})\/?$/);
  return m?.[1] ?? null;
}
