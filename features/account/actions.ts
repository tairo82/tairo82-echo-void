"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser, destroyAllSessions } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateLinkCode, sha256 } from "@/lib/auth/crypto";
import { changePasswordSchema, minecraftNicknameSchema, profileSchema } from "@/lib/validation/auth";
import { fieldErrors, formToObject } from "@/lib/validation/content";
import { rateLimit, LIMITS, formatRetry } from "@/lib/rate-limit";
import { saveImage, UploadError } from "@/lib/uploads";
import { recordActivity } from "@/lib/audit";
import { env } from "@/lib/env";
import type { ActionState } from "@/types";

const LINK_TTL_MS = 15 * 60_000;

async function me() {
  const u = await getCurrentUser();
  if (!u) throw new Error("Требуется вход");
  return u;
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await me();
  const parsed = profileSchema.safeParse(formToObject(fd, ["profilePublic", "allowMessages"]));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  await db.user.update({ where: { id: user.id }, data: { displayName: parsed.data.displayName, bio: parsed.data.bio || null, profilePublic: parsed.data.profilePublic, allowMessages: parsed.data.allowMessages } });
  await recordActivity(user.id, "PROFILE_UPDATED", "Профиль обновлён");
  revalidatePath("/account", "layout");
  return { ok: true, message: "Профиль сохранён" };
}

export async function uploadAvatarAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await me();
  const rl = rateLimit(`upload:${user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
  if (!rl.ok) return { error: `Слишком много загрузок. Повторите через ${formatRetry(rl.retryAfterSec)}` };
  try {
    const url = await saveImage(fd.get("avatar") as File, user.id, "avatar");
    await db.user.update({ where: { id: user.id }, data: { avatarUrl: url } });
  } catch (e) {
    return { error: e instanceof UploadError ? e.message : "Не удалось загрузить изображение" };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Аватар обновлён" };
}

export async function removeAvatarAction(): Promise<ActionState> {
  const user = await me();
  await db.user.update({ where: { id: user.id }, data: { avatarUrl: null } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Аватар удалён" };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await me();
  const rl = rateLimit(`chpass:${user.id}`, LIMITS.login.limit, LIMITS.login.windowMs);
  if (!rl.ok) return { error: `Слишком много попыток. Повторите через ${formatRetry(rl.retryAfterSec)}` };
  const parsed = changePasswordSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const acc = await db.account.findFirst({ where: { userId: user.id, provider: "credentials" } });
  if (!acc?.passwordHash || !(await verifyPassword(acc.passwordHash, parsed.data.currentPassword))) {
    return { fieldErrors: { currentPassword: ["Неверный текущий пароль"] } };
  }
  await db.account.update({ where: { id: acc.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  await destroyAllSessions(user.id, user.sessionId);
  await recordActivity(user.id, "PASSWORD_CHANGED", "Пароль изменён");
  return { ok: true, message: "Пароль изменён. Остальные сессии завершены." };
}

export async function revokeSessionAction(sessionId: string): Promise<ActionState> {
  const user = await me();
  if (typeof sessionId !== "string" || sessionId === user.sessionId) return { error: "Нельзя завершить текущую сессию здесь — используйте «Выйти»." };
  // deleteMany с userId — нельзя завершить чужую сессию
  await db.session.deleteMany({ where: { id: sessionId, userId: user.id } });
  revalidatePath("/account/settings");
  return { ok: true, message: "Сессия завершена" };
}

export async function markNotificationsReadAction() {
  const user = await me();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/account");
}

/* ───────── Привязка Minecraft ───────── */
export async function createLinkCodeAction(_: ActionState, fd: FormData): Promise<ActionState & { code?: string; expiresAt?: string }> {
  const user = await me();
  if (!user.emailVerified) return { error: "Сначала подтвердите email." };
  if (!env.minecraftSecret) return { error: "Привязка временно недоступна: интеграция с игровым сервером не подключена." };
  const existing = await db.minecraftProfile.findUnique({ where: { userId: user.id } });
  if (existing) return { error: "Minecraft-аккаунт уже привязан." };
  const rl = rateLimit(`link:${user.id}`, LIMITS.linkCode.limit, LIMITS.linkCode.windowMs);
  if (!rl.ok) return { error: `Слишком много запросов. Повторите через ${formatRetry(rl.retryAfterSec)}` };

  const parsed = minecraftNicknameSchema.safeParse(fd.get("nickname"));
  if (!parsed.success) return { fieldErrors: { nickname: parsed.error.issues.map((i) => i.message) } };

  await db.minecraftLinkRequest.updateMany({ where: { userId: user.id, status: "PENDING" }, data: { status: "CANCELLED" } });
  const code = generateLinkCode();
  const expiresAt = new Date(Date.now() + LINK_TTL_MS);
  await db.minecraftLinkRequest.create({ data: { userId: user.id, nickname: parsed.data, codeHash: sha256(code), expiresAt } });
  revalidatePath("/account/minecraft");
  // Код показывается один раз; в БД хранится только хэш
  return { ok: true, code, expiresAt: expiresAt.toISOString() };
}

export async function cancelLinkAction() {
  const user = await me();
  await db.minecraftLinkRequest.updateMany({ where: { userId: user.id, status: "PENDING" }, data: { status: "CANCELLED" } });
  revalidatePath("/account/minecraft");
}

export async function unlinkMinecraftAction(): Promise<ActionState> {
  const user = await me();
  const p = await db.minecraftProfile.findUnique({ where: { userId: user.id } });
  if (!p) return { error: "Аккаунт не привязан" };
  await db.minecraftProfile.delete({ where: { id: p.id } });
  await recordActivity(user.id, "MINECRAFT_UNLINKED", `Отвязан Minecraft-аккаунт ${p.nickname}`);
  revalidatePath("/account", "layout");
  return { ok: true, message: "Minecraft-аккаунт отвязан" };
}
