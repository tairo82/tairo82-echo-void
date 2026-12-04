import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/auth/crypto";
import { notify, recordActivity } from "@/lib/audit";
import { logger } from "@/lib/logger";

/**
 * Обработчики запросов игрового сервера. Вызываются ТОЛЬКО после проверки HMAC-подписи
 * (см. lib/integrations/minecraft-auth.ts). Формат описан в documentation/INTEGRATIONS.md.
 */

const uuid = z.string().trim().toLowerCase().regex(/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/).transform((u) => {
  const h = u.replace(/-/g, "");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
});
const nickname = z.string().regex(/^[A-Za-z0-9_]{3,16}$/);

type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, error: string): Result => ({ status, body: { ok: false, error } });

async function grantAchievementInternal(userId: string, key: string, source: "SERVER" | "SYSTEM") {
  const a = await db.achievement.findUnique({ where: { key } });
  if (!a) return null;
  const existing = await db.userAchievement.findUnique({ where: { userId_achievementId: { userId, achievementId: a.id } } });
  if (existing) return { achievement: a, created: false };
  await db.userAchievement.create({ data: { userId, achievementId: a.id, source } });
  await recordActivity(userId, "ACHIEVEMENT", `Получено достижение «${a.title}»`);
  await notify(userId, "Новое достижение", `«${a.title}»`, "/account");
  return { achievement: a, created: true };
}

async function profileByUuid(id: string) {
  return db.minecraftProfile.findUnique({ where: { uuid: id } });
}

export const handlers: Record<string, (body: unknown) => Promise<Result>> = {
  /** Подтверждение владения: игрок ввёл /link КОД на сервере. */
  async link(body) {
    const p = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/), uuid, nickname }).safeParse(body);
    if (!p.success) return fail(400, "invalid_payload");
    const req = await db.minecraftLinkRequest.findUnique({ where: { codeHash: sha256(p.data.code) } });
    if (!req || req.status !== "PENDING") return fail(404, "code_not_found");
    if (req.expiresAt < new Date()) {
      await db.minecraftLinkRequest.update({ where: { id: req.id }, data: { status: "EXPIRED" } });
      return fail(410, "code_expired");
    }
    // Код выдан на конкретный ник — чужой игрок не сможет использовать подсмотренный код
    if (req.nickname.toLowerCase() !== p.data.nickname.toLowerCase()) return fail(403, "nickname_mismatch");
    const [byUuid, byUser] = await Promise.all([profileByUuid(p.data.uuid), db.minecraftProfile.findUnique({ where: { userId: req.userId } })]);
    if (byUuid) return fail(409, "uuid_already_linked");
    if (byUser) return fail(409, "user_already_linked");

    await db.$transaction([
      db.minecraftProfile.create({ data: { userId: req.userId, uuid: p.data.uuid, nickname: p.data.nickname, lastSeenAt: new Date() } }),
      db.minecraftLinkRequest.update({ where: { id: req.id }, data: { status: "CONFIRMED", confirmedAt: new Date() } }),
    ]);
    await recordActivity(req.userId, "MINECRAFT_LINKED", `Привязан Minecraft-аккаунт ${p.data.nickname}`);
    await notify(req.userId, "Minecraft привязан", `Аккаунт ${p.data.nickname} подтверждён игровым сервером.`, "/account/minecraft");
    await grantAchievementInternal(req.userId, "linked_soul", "SYSTEM");
    const user = await db.user.findUnique({ where: { id: req.userId }, select: { handle: true } });
    logger.info("integration.minecraft.linked", { userId: req.userId });
    return { status: 200, body: { ok: true, handle: user?.handle } };
  },

  /** Выдача или отзыв достижения. */
  async achievement(body) {
    const p = z.object({ uuid, key: z.string().min(1).max(64), action: z.enum(["grant", "revoke"]).default("grant") }).safeParse(body);
    if (!p.success) return fail(400, "invalid_payload");
    const prof = await profileByUuid(p.data.uuid);
    if (!prof) return fail(404, "player_not_linked");
    if (p.data.action === "revoke") {
      const a = await db.achievement.findUnique({ where: { key: p.data.key } });
      if (!a) return fail(404, "achievement_not_found");
      await db.userAchievement.deleteMany({ where: { userId: prof.userId, achievementId: a.id } });
      return { status: 200, body: { ok: true, revoked: true } };
    }
    const r = await grantAchievementInternal(prof.userId, p.data.key, "SERVER");
    if (!r) return fail(404, "achievement_not_found");
    return { status: 200, body: { ok: true, created: r.created } };
  },

  /** Сюжетный прогресс: открытие сюжетного флага. */
  async story(body) {
    const p = z.object({ uuid, flag: z.string().min(3).max(64) }).safeParse(body);
    if (!p.success) return fail(400, "invalid_payload");
    const prof = await profileByUuid(p.data.uuid);
    if (!prof) return fail(404, "player_not_linked");
    const flag = await db.storyFlag.findUnique({ where: { key: p.data.flag } });
    if (!flag) return fail(404, "flag_not_found");
    const exists = await db.userStoryFlag.findUnique({ where: { userId_flagId: { userId: prof.userId, flagId: flag.id } } });
    if (!exists) {
      await db.userStoryFlag.create({ data: { userId: prof.userId, flagId: flag.id, source: "SERVER" } });
      await recordActivity(prof.userId, "STORY", `Сюжетное событие: «${flag.title}»`);
      const unlocked = await db.loreArticle.count({ where: { unlockFlagId: flag.id, published: true } });
      if (unlocked) await notify(prof.userId, "Открыты секретные материалы", `Событие «${flag.title}» открыло новые записи в лоре.`, "/lore/category/secret");
    }
    return { status: 200, body: { ok: true, created: !exists } };
  },

  /** Синхронизация статистики (значения передаются целиком, не приращениями). */
  async stats(body) {
    const n = z.number().int().min(0).max(2_000_000_000).optional();
    const p = z
      .object({
        uuid,
        nickname: nickname.optional(),
        stats: z.object({
          playtimeMinutes: n, deaths: n, mobKills: n, playerKills: n, blocksMined: n, blocksPlaced: n,
          distanceWalkedM: n, riftsClosed: n, artifactsFound: n, questsCompleted: n,
          extra: z.record(z.string().max(64), z.union([z.number(), z.string().max(200)])).optional(),
        }),
      })
      .safeParse(body);
    if (!p.success) return fail(400, "invalid_payload");
    const prof = await profileByUuid(p.data.uuid);
    if (!prof) return fail(404, "player_not_linked");
    const { extra, ...nums } = p.data.stats;
    await db.playerStatistics.upsert({ where: { profileId: prof.id }, update: { ...nums, ...(extra ? { extra } : {}) }, create: { profileId: prof.id, ...nums, ...(extra ? { extra } : {}) } });
    await db.minecraftProfile.update({ where: { id: prof.id }, data: { lastSeenAt: new Date(), ...(p.data.nickname ? { nickname: p.data.nickname } : {}) } });
    return { status: 200, body: { ok: true } };
  },

  /** Проверка связи. */
  async ping() {
    return { status: 200, body: { ok: true, time: new Date().toISOString() } };
  },
};
