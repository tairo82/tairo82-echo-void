import { describe, expect, it } from "vitest";
import { communityLink, launchText, parseMoscowInput, toMoscowInput } from "@/lib/launch";

const none = { serverLaunched: false, launchDate: null, discordUrl: null, telegramUrl: null, vkUrl: null, youtubeUrl: null, tiktokUrl: null };

describe("режим «Скоро открытие»", () => {
  it("кнопка сообщества ведёт на первую заполненную соцсеть", () => {
    expect(communityLink({ ...none, telegramUrl: "https://t.me/x", vkUrl: "https://vk.com/x" })).toEqual({ href: "https://t.me/x", label: "Telegram", external: true });
    expect(communityLink({ ...none, discordUrl: "https://discord.gg/x", telegramUrl: "https://t.me/x" }).label).toBe("Discord");
  });
  it("без соцсетей — регистрация на сайте", () => {
    expect(communityLink(none)).toEqual({ href: "/register", label: "сайт", external: false });
  });
  it("дата открытия или «будет объявлена»", () => {
    expect(launchText({ launchDate: null })).toBe("Дата открытия будет объявлена");
    expect(launchText({ launchDate: parseMoscowInput("2027-03-14") })).toBe("Открытие: 14 марта 2027 г.");
  });
  it("время открытия по Москве", () => {
    const d = parseMoscowInput("2027-01-03T18:00")!;
    expect(d.toISOString()).toBe("2027-01-03T15:00:00.000Z");
    expect(launchText({ launchDate: d })).toBe("Открытие: 3 января 2027 г. в 18:00 по Москве");
    expect(toMoscowInput(d)).toBe("2027-01-03T18:00");
    expect(parseMoscowInput("")).toBeNull();
    expect(Number.isNaN(parseMoscowInput("завтра")!.getTime())).toBe(true);
  });
});
