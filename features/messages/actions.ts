"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS, formatRetry } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { findPeerByHandle, getConversation, MESSAGE_MAX, orderedPair, sendBlocker, toChatMessage, type ChatMessage } from "./service";

export type SendState = { ok?: boolean; error?: string; message?: ChatMessage; nonce?: number };

const bodySchema = z
  .string()
  .transform((s) => s.replace(/\r\n/g, "\n").trim())
  .pipe(z.string().min(1, "Напишите сообщение").max(MESSAGE_MAX, `Максимум ${MESSAGE_MAX} символов`));

export async function sendMessageAction(handle: string, _: SendState, fd: FormData): Promise<SendState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Войдите, чтобы отправлять сообщения" };

  const parsed = bodySchema.safeParse(fd.get("body") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Некорректное сообщение" };

  const rl = rateLimit(`dm:${user.id}`, LIMITS.message.limit, LIMITS.message.windowMs);
  if (!rl.ok) return { error: `Слишком часто. Подождите ${formatRetry(rl.retryAfterSec)}` };

  const peer = await findPeerByHandle(handle);
  if (!peer) return { error: "Игрок не найден" };
  const blocked = await sendBlocker(user.id, peer);
  if (blocked) return { error: blocked };

  let conversation = await getConversation(user.id, peer.id);
  if (!conversation) {
    // Ограничение на число новых собеседников защищает от массовой рассылки
    const rlNew = rateLimit(`dm-new:${user.id}`, LIMITS.newConversation.limit, LIMITS.newConversation.windowMs);
    if (!rlNew.ok) return { error: `Слишком много новых диалогов. Повторите через ${formatRetry(rlNew.retryAfterSec)}` };
    conversation = await db.conversation.upsert({
      where: { userAId_userBId: orderedPair(user.id, peer.id) },
      update: {},
      create: orderedPair(user.id, peer.id),
    });
  }

  const now = new Date();
  const readField = conversation.userAId === user.id ? "aReadAt" : "bReadAt";
  const [msg] = await db.$transaction([
    db.directMessage.create({ data: { conversationId: conversation.id, senderId: user.id, body: parsed.data, createdAt: now } }),
    db.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: now, [readField]: now } }),
  ]);
  logger.info("dm.sent", { conversationId: conversation.id });
  revalidatePath("/account/messages");
  return { ok: true, message: toChatMessage(msg, user.id), nonce: Date.now() };
}

/** Заблокировать или разблокировать собеседника. */
export async function toggleBlockAction(handle: string): Promise<{ ok?: boolean; error?: string; blocked?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Требуется вход" };
  const peer = await findPeerByHandle(handle);
  if (!peer || peer.id === user.id) return { error: "Игрок не найден" };
  const key = { blockerId_blockedId: { blockerId: user.id, blockedId: peer.id } };
  const existing = await db.userBlock.findUnique({ where: key });
  if (existing) await db.userBlock.delete({ where: key });
  else await db.userBlock.create({ data: { blockerId: user.id, blockedId: peer.id } });
  revalidatePath(`/account/messages/${peer.handle}`);
  revalidatePath("/account/messages");
  return { ok: true, blocked: !existing };
}
