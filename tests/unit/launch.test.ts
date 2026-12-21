import { describe, expect, it } from "vitest";
import { communityLink, launchText } from "@/lib/launch";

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
    expect(launchText({ launchDate: new Date("2027-03-14T00:00:00Z") })).toMatch(/^Открытие: 14 марта 2027/);
  });
});
