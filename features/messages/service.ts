import "server-only";
import { db } from "@/lib/db";

/**
 * Личные сообщения. Все функции принимают id текущего пользователя и сами проверяют,
 * что он участник диалога, — чужую переписку получить нельзя.
 */

export const MESSAGE_MAX = 2000;
export const PAGE_SIZE = 50;

/** Пара в каноническом порядке: один диалог на двух пользователей. */
export function orderedPair(a: string, b: string) {
  return a < b ? { userAId: a, userBId: b } : { userAId: b, userBId: a };
}

export type ChatPeer = {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  allowMessages: boolean;
  banned: boolean;
};

export type ChatMessage = { id: string; body: string; createdAt: string; mine: boolean };

const peerSelect = { id: true, handle: true, displayName: true, avatarUrl: true, allowMessages: true, bannedAt: true } as const;

function toPeer(u: { id: string; handle: string; displayName: string; avatarUrl: string | null; allowMessages: boolean; bannedAt: Date | null }): ChatPeer {
  return { id: u.id, handle: u.handle, displayName: u.displayName, avatarUrl: u.avatarUrl, allowMessages: u.allowMessages, banned: !!u.bannedAt };
}

export function toChatMessage(m: { id: string; body: string; createdAt: Date; senderId: string }, viewerId: string): ChatMessage {
  return { id: m.id, body: m.body, createdAt: m.createdAt.toISOString(), mine: m.senderId === viewerId };
}

export async function findPeerByHandle(handle: string) {
  const u = await db.user.findUnique({ where: { handle: handle.toLowerCase() }, select: peerSelect });
  return u ? toPeer(u) : null;
}

/** Блокировки между двумя пользователями в обе стороны. */
export async function blockState(viewerId: string, peerId: string) {
  const rows = await db.userBlock.findMany({
    where: { OR: [{ blockerId: viewerId, blockedId: peerId }, { blockerId: peerId, blockedId: viewerId }] },
    select: { blockerId: true },
  });
  return { iBlocked: rows.some((r) => r.blockerId === viewerId), blockedMe: rows.some((r) => r.blockerId === peerId) };
}

/** Почему нельзя написать (или null, если можно). Тексты показываются пользователю. */
export async function sendBlocker(senderId: string, peer: ChatPeer): Promise<string | null> {
  if (peer.id === senderId) return "Нельзя написать самому себе";
  if (peer.banned) return "Этот игрок заблокирован администрацией";
  const b = await blockState(senderId, peer.id);
  if (b.iBlocked) return "Вы заблокировали этого игрока. Разблокируйте, чтобы написать.";
  if (b.blockedMe) return "Игрок ограничил отправку ему сообщений";
  if (!peer.allowMessages) return "Игрок закрыл личные сообщения";
  return null;
}

export async function getConversation(viewerId: string, peerId: string) {
  return db.conversation.findUnique({ where: { userAId_userBId: orderedPair(viewerId, peerId) } });
}

/** Последние сообщения диалога (старые сверху). */
export async function loadMessages(conversationId: string, viewerId: string, opts: { after?: Date } = {}) {
  if (opts.after) {
    const rows = await db.directMessage.findMany({
      where: { conversationId, createdAt: { gt: opts.after } },
      orderBy: { createdAt: "asc" },
      take: PAGE_SIZE,
    });
    return rows.map((m) => toChatMessage(m, viewerId));
  }
  const rows = await db.directMessage.findMany({ where: { conversationId }, orderBy: { createdAt: "desc" }, take: PAGE_SIZE });
  return rows.reverse().map((m) => toChatMessage(m, viewerId));
}

/** Отметить диалог прочитанным текущим пользователем. */
export async function markRead(conversation: { id: string; userAId: string }, viewerId: string) {
  const field = conversation.userAId === viewerId ? "aReadAt" : "bReadAt";
  await db.conversation.update({ where: { id: conversation.id }, data: { [field]: new Date() } });
}

function isUnread(c: { userAId: string; aReadAt: Date | null; bReadAt: Date | null; lastMessageAt: Date }, viewerId: string, lastSenderId?: string) {
  if (lastSenderId === viewerId) return false;
  const readAt = c.userAId === viewerId ? c.aReadAt : c.bReadAt;
  return !readAt || readAt < c.lastMessageAt;
}

/** Список диалогов для страницы «Сообщения». */
export async function listConversations(viewerId: string) {
  const rows = await db.conversation.findMany({
    where: { OR: [{ userAId: viewerId }, { userBId: viewerId }], messages: { some: {} } },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    include: {
      userA: { select: peerSelect },
      userB: { select: peerSelect },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, senderId: true, createdAt: true } },
    },
  });
  return rows.map((c) => {
    const peer = toPeer(c.userAId === viewerId ? c.userB : c.userA);
    const last = c.messages[0];
    return {
      id: c.id,
      peer,
      lastMessage: last ? { body: last.body, mine: last.senderId === viewerId, createdAt: last.createdAt } : null,
      unread: isUnread(c, viewerId, last?.senderId),
    };
  });
}

/** Количество диалогов с непрочитанными сообщениями (для значка в шапке). */
export async function countUnread(viewerId: string) {
  const rows = await db.conversation.findMany({
    where: { OR: [{ userAId: viewerId }, { userBId: viewerId }] },
    select: {
      userAId: true,
      aReadAt: true,
      bReadAt: true,
      lastMessageAt: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true } },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 200,
  });
  return rows.filter((c) => c.messages.length && isUnread(c, viewerId, c.messages[0].senderId)).length;
}
