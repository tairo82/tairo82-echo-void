import { formatDate } from "@/lib/utils";

type LaunchSettings = {
  serverLaunched: boolean;
  launchDate: Date | null;
  discordUrl: string | null;
  telegramUrl: string | null;
  vkUrl: string | null;
  youtubeUrl: string | null;
  tiktokUrl: string | null;
};

export type CommunityLink = { href: string; label: string; external: boolean };

/**
 * Куда вести кнопку «Присоединиться к сообществу», пока сервер не открыт:
 * первая заполненная соцсеть из настроек, иначе — регистрация на сайте.
 */
export function communityLink(s: LaunchSettings): CommunityLink {
  const links: [string | null, string][] = [
    [s.discordUrl, "Discord"],
    [s.telegramUrl, "Telegram"],
    [s.vkUrl, "ВКонтакте"],
    [s.youtubeUrl, "YouTube"],
    [s.tiktokUrl, "TikTok"],
  ];
  const found = links.find(([url]) => url);
  return found ? { href: found[0]!, label: found[1], external: true } : { href: "/register", label: "сайт", external: false };
}

/** «Открытие: 14 марта 2027 г.» или «Дата открытия будет объявлена». */
export function launchText(s: Pick<LaunchSettings, "launchDate">) {
  return s.launchDate ? `Открытие: ${formatDate(s.launchDate)}` : "Дата открытия будет объявлена";
}
