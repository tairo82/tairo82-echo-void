import { describe, expect, it } from "vitest";
import { plural, slugify } from "@/lib/utils";
import { ROLE_DEFINITIONS, PERMISSIONS, hasPermission } from "@/lib/auth/permissions";
import { parseInviteCode } from "@/lib/integrations/discord-parse";

describe("slugify", () => {
  it("транслитерирует русский текст", () => {
    expect(slugify("Пробуждение Разлома!")).toBe("probuzhdenie-razloma");
    expect(slugify("  Сезон  I: Эхо  ")).toBe("sezon-i-eho");
  });
});

describe("plural", () => {
  it.each([[1, "игрок"], [2, "игрока"], [5, "игроков"], [11, "игроков"], [21, "игрок"], [104, "игрока"]] as const)("%i → %s", (n, w) => {
    expect(plural(n, ["игрок", "игрока", "игроков"])).toBe(w);
  });
});

describe("роли и разрешения", () => {
  it("owner и administrator имеют все разрешения", () => {
    const all = Object.keys(PERMISSIONS);
    for (const k of ["owner", "administrator"]) expect(ROLE_DEFINITIONS.find((r) => r.key === k)!.permissions.sort()).toEqual(all.sort());
  });
  it("user не имеет доступа к админке", () => {
    expect(hasPermission(ROLE_DEFINITIONS.find((r) => r.key === "user")!.permissions, "admin.access")).toBe(false);
  });
  it("editor не может управлять игроками и настройками", () => {
    const p = ROLE_DEFINITIONS.find((r) => r.key === "editor")!.permissions;
    expect(hasPermission(p, "users.ban")).toBe(false);
    expect(hasPermission(p, "settings.manage")).toBe(false);
    expect(hasPermission(p, "news.manage")).toBe(true);
  });
  it("приоритеты ролей убывают", () => {
    const pr = ROLE_DEFINITIONS.map((r) => r.priority);
    expect([...pr].sort((a, b) => b - a)).toEqual(pr);
  });
});

describe("Discord invite", () => {
  it.each([
    ["https://discord.gg/abcDEF", "abcDEF"],
    ["https://discord.com/invite/void-echo", "void-echo"],
    ["https://evil.com/discord.gg/x", null],
    ["", null],
  ])("%s", (url, code) => expect(parseInviteCode(url)).toBe(code));
});
