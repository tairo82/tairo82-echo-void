"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission, type CurrentUser } from "@/lib/auth/session";
import { audit, notify, recordActivity } from "@/lib/audit";
import { guard } from "../shared";
import type { ActionState } from "@/types";

/** Нельзя управлять пользователем с равной или более высокой ролью (кроме Owner). */
async function assertCanManage(actor: CurrentUser, targetId: string) {
  if (actor.id === targetId) throw new Error("SELF");
  const target = await db.user.findUniqueOrThrow({ where: { id: targetId }, include: { role: true } });
  if (actor.role.key !== "owner" && target.role.priority >= actor.role.priority) throw new Error("PRIORITY");
  return target;
}

function explain(e: unknown): ActionState | null {
  const m = String((e as Error)?.message);
  if (m === "SELF") return { error: "Нельзя выполнить это действие над собственным аккаунтом" };
  if (m === "PRIORITY") return { error: "Нельзя управлять пользователем с равной или более высокой ролью" };
  return null;
}

export async function setUserRoleAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("users.roles");
    try {
      const target = await assertCanManage(actor, userId);
      const role = await db.role.findUnique({ where: { key: String(fd.get("role") || "") } });
      if (!role) return { error: "Роль не найдена" };
      if (actor.role.key !== "owner" && role.priority >= actor.role.priority) return { error: "Нельзя назначить роль, равную или выше вашей" };
      await db.user.update({ where: { id: userId }, data: { roleId: role.id } });
      await audit({ actorId: actor.id, action: "user.role", entityType: "User", entityId: userId, targetUserId: userId, details: { from: target.role.key, to: role.key } });
      revalidatePath(`/admin/users/${userId}`);
      return { ok: true, message: `Роль изменена на ${role.name}` };
    } catch (e) {
      return explain(e) ?? Promise.reject(e);
    }
  });
}

export async function banUserAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("users.ban");
    try {
      await assertCanManage(actor, userId);
      const reason = String(fd.get("reason") || "").trim().slice(0, 300) || null;
      await db.$transaction([
        db.user.update({ where: { id: userId }, data: { bannedAt: new Date(), banReason: reason } }),
        db.session.deleteMany({ where: { userId } }),
      ]);
      await audit({ actorId: actor.id, action: "user.ban", entityType: "User", entityId: userId, targetUserId: userId, details: { reason } });
      revalidatePath(`/admin/users/${userId}`);
      return { ok: true, message: "Доступ к сайту заблокирован, сессии завершены" };
    } catch (e) {
      return explain(e) ?? Promise.reject(e);
    }
  });
}

export async function unbanUserAction(userId: string): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("users.ban");
    try {
      await assertCanManage(actor, userId);
      await db.user.update({ where: { id: userId }, data: { bannedAt: null, banReason: null } });
      await audit({ actorId: actor.id, action: "user.unban", entityType: "User", entityId: userId, targetUserId: userId });
      revalidatePath(`/admin/users/${userId}`);
      return { ok: true, message: "Блокировка снята" };
    } catch (e) {
      return explain(e) ?? Promise.reject(e);
    }
  });
}

export async function grantAchievementAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("achievements.grant");
    const a = await db.achievement.findUnique({ where: { id: String(fd.get("achievementId") || "") } });
    if (!a) return { error: "Выберите достижение" };
    const exists = await db.userAchievement.findUnique({ where: { userId_achievementId: { userId, achievementId: a.id } } });
    if (exists) return { error: "Достижение уже выдано" };
    await db.userAchievement.create({ data: { userId, achievementId: a.id, source: "ADMIN" } });
    await recordActivity(userId, "ACHIEVEMENT", `Получено достижение «${a.title}»`);
    await notify(userId, "Новое достижение", `Администрация вручила вам «${a.title}»`, "/account");
    await audit({ actorId: actor.id, action: "achievement.grant", entityType: "Achievement", entityId: a.id, targetUserId: userId, details: { key: a.key } });
    revalidatePath(`/admin/users/${userId}`);
    return { ok: true, message: "Достижение выдано" };
  });
}

export async function revokeAchievementAction(userAchievementId: string): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("achievements.grant");
    const ua = await db.userAchievement.delete({ where: { id: userAchievementId }, include: { achievement: true } });
    await audit({ actorId: actor.id, action: "achievement.revoke", entityType: "Achievement", entityId: ua.achievementId, targetUserId: ua.userId, details: { key: ua.achievement.key } });
    return { ok: true, message: "Достижение отозвано" };
  });
}

export async function toggleAchievementVisibilityAction(userAchievementId: string): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("achievements.grant");
    const ua = await db.userAchievement.findUniqueOrThrow({ where: { id: userAchievementId }, include: { achievement: true } });
    await db.userAchievement.update({ where: { id: ua.id }, data: { visible: !ua.visible } });
    await audit({ actorId: actor.id, action: ua.visible ? "achievement.hide" : "achievement.show", entityType: "Achievement", entityId: ua.achievementId, targetUserId: ua.userId, details: { key: ua.achievement.key } });
    return { ok: true, message: ua.visible ? "Скрыто из публичного профиля" : "Показано в профиле" };
  });
}

export async function grantStoryFlagAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("lore.secret");
    const flag = await db.storyFlag.findUnique({ where: { id: String(fd.get("flagId") || "") } });
    if (!flag) return { error: "Выберите флаг" };
    await db.userStoryFlag.upsert({ where: { userId_flagId: { userId, flagId: flag.id } }, update: {}, create: { userId, flagId: flag.id, source: "ADMIN" } });
    await recordActivity(userId, "STORY", `Сюжетное событие: «${flag.title}»`);
    await audit({ actorId: actor.id, action: "storyflag.grant", entityType: "StoryFlag", entityId: flag.id, targetUserId: userId, details: { key: flag.key } });
    revalidatePath(`/admin/users/${userId}`);
    return { ok: true, message: "Сюжетный флаг выдан" };
  });
}

export async function revokeStoryFlagAction(userId: string, flagId: string): Promise<ActionState> {
  return guard(async () => {
    const actor = await assertPermission("lore.secret");
    await db.userStoryFlag.delete({ where: { userId_flagId: { userId, flagId } } });
    await audit({ actorId: actor.id, action: "storyflag.revoke", entityType: "StoryFlag", entityId: flagId, targetUserId: userId });
    return { ok: true, message: "Флаг отозван" };
  });
}
