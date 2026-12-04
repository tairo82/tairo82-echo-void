import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export function isMailConfigured() {
  return !!env.smtp.host;
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransport() {
  if (!isMailConfigured()) return null;
  transporter ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
  });
  return transporter;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, body: string, action?: { label: string; url: string }) {
  return `<!doctype html><html lang="ru"><body style="margin:0;background:#08080f;color:#ecebf5;font-family:Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="letter-spacing:.3em;font-size:11px;color:#b69cff;text-transform:uppercase">Эхо Пустоты</p>
<h1 style="font-size:22px;margin:8px 0 16px">${escapeHtml(title)}</h1>
<p style="color:#a3a1b8;line-height:1.6">${escapeHtml(body)}</p>
${action ? `<p style="margin:28px 0"><a href="${escapeHtml(action.url)}" style="background:#8b5cf6;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;display:inline-block">${escapeHtml(action.label)}</a></p><p style="color:#6d6b83;font-size:12px;word-break:break-all">${escapeHtml(action.url)}</p>` : ""}
<p style="color:#6d6b83;font-size:12px;margin-top:32px">Если вы не запрашивали это письмо — просто проигнорируйте его.</p>
</div></body></html>`;
}

export type MailResult = { delivered: boolean; reason?: string };

async function send(to: string, subject: string, html: string, text: string): Promise<MailResult> {
  const t = getTransport();
  if (!t) {
    if (!env.isProduction) {
      // Режим разработки: SMTP не настроен — выводим письмо в консоль сервера.
      logger.info("mail.dev-console", { to, subject, text });
      return { delivered: true, reason: "dev-console" };
    }
    logger.warn("mail.not-configured", { subject });
    return { delivered: false, reason: "not-configured" };
  }
  try {
    await t.sendMail({ from: env.smtp.from, to, subject, html, text });
    return { delivered: true };
  } catch (e) {
    logger.error("mail.failed", { subject, error: String(e) });
    return { delivered: false, reason: "smtp-error" };
  }
}

export function sendVerificationEmail(to: string, token: string) {
  const url = `${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const body = "Подтвердите адрес электронной почты, чтобы завершить регистрацию. Ссылка действует 24 часа.";
  return send(to, "Подтверждение email — Эхо Пустоты", layout("Подтверждение адреса", body, { label: "Подтвердить email", url }), `${body}\n${url}`);
}

export function sendPasswordResetEmail(to: string, token: string) {
  const url = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const body = "Мы получили запрос на восстановление пароля. Ссылка действует 1 час и может быть использована один раз.";
  return send(to, "Восстановление пароля — Эхо Пустоты", layout("Восстановление пароля", body, { label: "Задать новый пароль", url }), `${body}\n${url}`);
}
