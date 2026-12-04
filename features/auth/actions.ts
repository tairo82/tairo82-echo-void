"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroyAllSessions, destroyCurrentSession, getCurrentUser } from "@/lib/auth/session";
import { DEFAULT_ROLE_KEY } from "@/lib/auth/permissions";
import { forgotSchema, loginSchema, registerSchema, resetSchema, safeNextPath } from "@/lib/validation/auth";
import { fieldErrors, formToObject } from "@/lib/validation/content";
import { rateLimit, LIMITS, formatRetry } from "@/lib/rate-limit";
import { getClientIp, getUserAgent } from "@/lib/request";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mail";
import { recordActivity } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { logger } from "@/lib/logger";
import type { ActionState } from "@/types";

/** Значения формы для повторного заполнения — пароли никогда не возвращаются. */
function keep(fd: FormData, ...keys: string[]) {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = fd.get(k);
    if (typeof v === "string") out[k] = v.slice(0, 200);
  }
  return out;
}

const VERIFY_TTL = 24 * 3600_000;
const RESET_TTL = 3600_000;

async function issueToken(userId: string, purpose: "EMAIL_VERIFY" | "PASSWORD_RESET", ttl: number) {
  // Старые неиспользованные токены того же назначения аннулируются
  await db.verificationToken.deleteMany({ where: { userId, purpose, consumedAt: null } });
  const token = generateToken(32);
  await db.verificationToken.create({ data: { userId, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttl) } });
  return token;
}

/* ───────── Регистрация ───────── */
export async function registerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const settings = await getSettings();
  if (!settings.registrationOpen) return { error: "Регистрация временно закрыта." };

  const ip = await getClientIp();
  const rl = rateLimit(`register:${ip}`, LIMITS.register.limit, LIMITS.register.windowMs);
  if (!rl.ok) return { error: `Слишком много попыток. Повторите через ${formatRetry(rl.retryAfterSec)}` };

  const values = keep(formData, "email", "handle", "displayName");
  const parsed = registerSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { email, handle, displayName, password } = parsed.data;

  const [emailTaken, handleTaken] = await Promise.all([
    db.user.findUnique({ where: { email }, select: { id: true } }),
    db.user.findUnique({ where: { handle }, select: { id: true } }),
  ]);
  if (handleTaken) return { fieldErrors: { handle: ["Этот адрес профиля уже занят"] }, values };
  if (emailTaken) return { fieldErrors: { email: ["Аккаунт с таким email уже существует. Войдите или восстановите пароль."] }, values };

  const role = await db.role.findUniqueOrThrow({ where: { key: DEFAULT_ROLE_KEY } });
  const passwordHash = await hashPassword(password);
  let userId: string;
  try {
    const user = await db.user.create({
      data: {
        email,
        handle,
        displayName,
        roleId: role.id,
        accounts: { create: { provider: "credentials", providerAccountId: email, passwordHash } },
        activities: { create: { kind: "REGISTERED", message: "Добро пожаловать в «Эхо Пустоты»" } },
      },
    });
    userId = user.id;
  } catch {
    return { error: "Не удалось создать аккаунт. Возможно, email или адрес профиля уже заняты.", values };
  }

  const token = await issueToken(userId, "EMAIL_VERIFY", VERIFY_TTL);
  const mail = await sendVerificationEmail(email, token);
  await createSession(userId, { ip, userAgent: await getUserAgent() });
  logger.info("auth.register", { userId });
  redirect(mail.delivered ? "/account?welcome=1" : "/account?welcome=1&mail=failed");
}

/* ───────── Вход ───────── */
export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ip = await getClientIp();
  const values = keep(formData, "email");
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { email, password } = parsed.data;

  const byIp = rateLimit(`login:ip:${ip}`, LIMITS.login.limit * 3, LIMITS.login.windowMs);
  const byEmail = rateLimit(`login:email:${email}`, LIMITS.login.limit, LIMITS.login.windowMs);
  if (!byIp.ok || !byEmail.ok) {
    return { error: `Слишком много попыток входа. Повторите через ${formatRetry(Math.max(byIp.retryAfterSec, byEmail.retryAfterSec))}`, values };
  }

  const account = await db.account.findUnique({
    where: { provider_providerAccountId: { provider: "credentials", providerAccountId: email } },
    include: { user: true },
  });
  if (!account?.passwordHash) {
    await burnPasswordCheck(password); // выравнивание времени ответа
    return { error: "Неверный email или пароль", values };
  }
  if (!(await verifyPassword(account.passwordHash, password))) {
    logger.warn("auth.login.failed", { userId: account.userId });
    return { error: "Неверный email или пароль", values };
  }
  if (account.user.bannedAt) {
    return { error: `Доступ к сайту ограничен${account.user.banReason ? `: ${account.user.banReason}` : ""}.`, values };
  }

  await createSession(account.userId, { ip, userAgent: await getUserAgent() });
  await db.user.update({ where: { id: account.userId }, data: { lastLoginAt: new Date() } });
  await recordActivity(account.userId, "LOGIN", "Вход на сайт");
  redirect(safeNextPath(formData.get("next")));
}

/* ───────── Выход ───────── */
export async function logoutAction() {
  await destroyCurrentSession();
  redirect("/");
}

export async function logoutEverywhereAction() {
  const user = await getCurrentUser();
  if (user) await destroyAllSessions(user.id);
  await destroyCurrentSession();
  redirect("/login?loggedOut=all");
}

/* ───────── Подтверждение email ───────── */
export async function verifyEmailAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") || "");
  if (token.length < 20 || token.length > 200) return { error: "Ссылка недействительна." };
  const row = await db.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.purpose !== "EMAIL_VERIFY" || row.consumedAt || row.expiresAt < new Date()) {
    return { error: "Ссылка недействительна или устарела. Запросите новое письмо в личном кабинете." };
  }
  await db.$transaction([
    db.verificationToken.update({ where: { id: row.id }, data: { consumedAt: new Date() } }),
    db.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } }),
    db.userActivity.create({ data: { userId: row.userId, kind: "EMAIL_VERIFIED", message: "Адрес электронной почты подтверждён" } }),
  ]);
  return { ok: true, message: "Email подтверждён. Добро пожаловать!" };
}

export async function resendVerificationAction(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Войдите в аккаунт" };
  if (user.emailVerified) return { message: "Email уже подтверждён" };
  const rl = rateLimit(`verify-resend:${user.id}`, LIMITS.emailResend.limit, LIMITS.emailResend.windowMs);
  if (!rl.ok) return { error: `Повторите через ${formatRetry(rl.retryAfterSec)}` };
  const token = await issueToken(user.id, "EMAIL_VERIFY", VERIFY_TTL);
  const r = await sendVerificationEmail(user.email, token);
  return r.delivered ? { ok: true, message: "Письмо отправлено. Проверьте почту." } : { error: "Отправка писем временно недоступна. Обратитесь к администрации." };
}

/* ───────── Восстановление пароля ───────── */
export async function forgotPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ip = await getClientIp();
  const rl = rateLimit(`forgot:${ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.windowMs);
  if (!rl.ok) return { error: `Слишком много запросов. Повторите через ${formatRetry(rl.retryAfterSec)}` };
  const parsed = forgotSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keep(formData, "email") };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user && !user.bannedAt) {
    const token = await issueToken(user.id, "PASSWORD_RESET", RESET_TTL);
    await sendPasswordResetEmail(user.email, token);
  }
  // Одинаковый ответ — не раскрываем, зарегистрирован ли email
  return { ok: true, message: "Если аккаунт с таким email существует, мы отправили на него ссылку для восстановления." };
}

export async function resetPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), error: parsed.error.issues.some((i) => i.path[0] === "token") ? "Ссылка недействительна." : undefined };
  const row = await db.verificationToken.findUnique({ where: { tokenHash: sha256(parsed.data.token) } });
  if (!row || row.purpose !== "PASSWORD_RESET" || row.consumedAt || row.expiresAt < new Date()) {
    return { error: "Ссылка недействительна или устарела. Запросите восстановление заново." };
  }
  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction([
    db.verificationToken.update({ where: { id: row.id }, data: { consumedAt: new Date() } }),
    db.account.updateMany({ where: { userId: row.userId, provider: "credentials" }, data: { passwordHash } }),
    // Ссылка пришла на почту — значит, владение email подтверждено
    db.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: row.userId } }),
    db.userActivity.create({ data: { userId: row.userId, kind: "PASSWORD_CHANGED", message: "Пароль восстановлен по email" } }),
  ]);
  return { ok: true, message: "Пароль изменён. Все активные сессии завершены — войдите с новым паролем." };
}
