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

const mskTime = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });

/** Время по Москве, если оно задано (не полночь): «18:00». */
export function launchTime(d: Date) {
  const t = mskTime.format(d);
  return t === "00:00" ? null : t;
}

/** «Открытие: 3 января 2027 г. в 18:00 по Москве» или «Дата открытия будет объявлена». */
export function launchText(s: Pick<LaunchSettings, "launchDate">) {
  if (!s.launchDate) return "Дата открытия будет объявлена";
  const t = launchTime(s.launchDate);
  return `Открытие: ${formatDate(s.launchDate)}${t ? ` в ${t} по Москве` : ""}`;
}

/** Значение для <input type="datetime-local"> по московскому времени. */
export function toMoscowInput(d: Date | null) {
  if (!d) return "";
  const m = new Date(d.getTime() + 3 * 60 * 60 * 1000);
  return m.toISOString().slice(0, 16);
}

/** «2027-01-03T18:00» или «2027-01-03» (время по Москве) → Date; пусто → null. */
export function parseMoscowInput(v: string) {
  const s = v.trim();
  if (!s) return null;
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/.exec(s);
  if (!m) return new Date(NaN);
  return new Date(`${m[1]}T${m[2] ?? "00:00"}:00+03:00`);
}
