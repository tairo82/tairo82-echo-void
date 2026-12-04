import "server-only";
import { resolveAppUrl } from "./app-url";

export { resolveAppUrl };

/** Безопасный доступ к серверным переменным окружения. Никогда не импортируйте в клиентский код. */
export const env = {
  get appUrl() {
    return resolveAppUrl();
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get authSecret() {
    const s = process.env.AUTH_SECRET;
    if (!s || s.length < 32) {
      if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET должен быть задан (минимум 32 символа)");
      return "dev-only-insecure-secret-change-me-please-0000";
    }
    return s;
  },
  get uploadDir() {
    return process.env.UPLOAD_DIR || "./storage/uploads";
  },
  get uploadMaxBytes() {
    return Math.max(1, Number(process.env.UPLOAD_MAX_MB || 8)) * 1024 * 1024;
  },
  get minecraftSecret() {
    return process.env.MINECRAFT_INTEGRATION_SECRET || "";
  },
  get discordNewsWebhook() {
    return process.env.DISCORD_NEWS_WEBHOOK_URL || "";
  },
  get smtp() {
    return {
      host: process.env.SMTP_HOST || "",
      port: Number(process.env.SMTP_PORT || 587),
      user: process.env.SMTP_USER || "",
      password: process.env.SMTP_PASSWORD || "",
      secure: process.env.SMTP_SECURE === "true",
      from: process.env.MAIL_FROM || "Эхо Пустоты <no-reply@localhost>",
    };
  },
};
