import "server-only";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getClientIp } from "@/lib/request";
import type { Prisma } from "@/lib/generated/prisma/client";

/** Журнал действий администрации. Пишется для каждого изменения через админ-панель. */
export async function audit(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  targetUserId?: string | null;
  details?: Prisma.InputJsonValue;
}) {
  const ip = await getClientIp().catch(() => null);
  await db.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      targetUserId: params.targetUserId ?? null,
      details: params.details,
      ipAddress: ip,
    },
  });
  logger.info("audit", { actor: params.actorId, action: params.action, entity: params.entityType, id: params.entityId });
}

export async function recordActivity(userId: string, kind: Prisma.UserActivityCreateInput["kind"], message: string) {
  await db.userActivity.create({ data: { userId, kind, message } });
}

export async function notify(userId: string, title: string, body: string, link?: string) {
  await db.notification.create({ data: { userId, title, body, link } });
}
