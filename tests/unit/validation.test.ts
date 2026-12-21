import { describe, expect, it } from "vitest";
import { registerSchema, safeNextPath, minecraftNicknameSchema, passwordSchema } from "@/lib/validation/auth";
import { newsSchema, settingsSchema } from "@/lib/validation/content";

const validRegister = { email: "Test@Example.com ", handle: "Void_Walker", displayName: "Путник", password: "secret12345", passwordConfirm: "secret12345", acceptTerms: "on" };

describe("регистрация", () => {
  it("нормализует email и адрес профиля", () => {
    const r = registerSchema.parse(validRegister);
    expect(r.email).toBe("test@example.com");
    expect(r.handle).toBe("void_walker");
  });
  it("отклоняет несовпадающие пароли", () => {
    expect(registerSchema.safeParse({ ...validRegister, passwordConfirm: "other12345x" }).success).toBe(false);
  });
  it("отклоняет зарезервированные адреса и спецсимволы", () => {
    expect(registerSchema.safeParse({ ...validRegister, handle: "admin" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, handle: "<script>" }).success).toBe(false);
  });
  it("требует принятия соглашения", () => {
    const { acceptTerms: _, ...rest } = validRegister;
    expect(registerSchema.safeParse(rest).success).toBe(false);
  });
  it("пароль: длина и состав", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("пароль123456").success).toBe(true);
  });
});

describe("safeNextPath — защита от open redirect", () => {
  it.each([
    ["/account", "/account"],
    ["/news/abc", "/news/abc"],
    ["//evil.com", "/account"],
    ["https://evil.com", "/account"],
    ["/\\evil.com", "/account"],
    [undefined, "/account"],
  ])("%s → %s", (input, out) => expect(safeNextPath(input)).toBe(out));
});

describe("Minecraft-ник", () => {
  it.each(["Notch", "Void_Walker", "abc"])("валиден: %s", (n) => expect(minecraftNicknameSchema.safeParse(n).success).toBe(true));
  it.each(["ab", "toolongnickname_17", "ник", "a b c"])("невалиден: %s", (n) => expect(minecraftNicknameSchema.safeParse(n).success).toBe(false));
});

describe("контент", () => {
  it("запрещает javascript: в ссылке на обложку", () => {
    const r = newsSchema.safeParse({ title: "Заголовок", slug: "", excerpt: "Описание новости", content: "Текст новости длинный", category: "PROJECT", coverUrl: "javascript:alert(1)", seasonId: "", pinned: false, published: false });
    expect(r.success).toBe(false);
  });
  it("адрес сервера без схемы и порта", () => {
    const base = { projectName: "Эхо", tagline: "Слоган", serverPort: "25565", minecraftVersion: "1.21.4", statusEnabled: true, registrationOpen: true, discordUrl: "", telegramUrl: "", youtubeUrl: "", vkUrl: "", tiktokUrl: "", logoUrl: "", heroImageUrl: "", ogImageUrl: "", festiveMode: "auto", festiveGreeting: "С Новым годом!", serverLaunched: false, launchDate: "" };
    expect(settingsSchema.safeParse({ ...base, serverAddress: "play.example.com" }).success).toBe(true);
    expect(settingsSchema.safeParse({ ...base, serverAddress: "http://x" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...base, serverAddress: "play.example.com", festiveMode: "always" }).success).toBe(false);
  });
});
