import "server-only";
import { db } from "@/lib/db";

/**
 * Личные сообщения и группы. Каждая функция, получающая беседу, проверяет,
 * что текущий пользователь — её участник. Чужую переписку получить нельзя.
 */

export const MESSAGE_MAX = 2000;
export const PAGE_SIZE = 60;
export const GROUP_MAX_MEMBERS = 20;
export const GROUP_TITLE_MAX = 60;

const userSelect = { id: true, handle: true, displayName: true, avatarUrl: true, allowMessages: true, bannedAt: true } as const;

type UserRow = { id: string; handle: string; displayName: string; avatarUrl: string | null; allowMessages: boolean; bannedAt: Date | null };

export type ChatUser = { id: string; handle: string; displayName: string; avatarUrl: string | null; allowMessages: boolean; banned: boolean };

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  mine: boolean;
  system: boolean;
  sender: { handle: string; displayName: string; avatarUrl: string | null } | null;
  image: { url: string; width: number; height: number } | null;
};

export function toChatUser(u: UserRow): ChatUser {
  return { id: u.id, handle: u.handle, displayName: u.displayName, avatarUrl: u.avatarUrl, allowMessages: u.allowMessages, banned: !!u.bannedAt };
}

type MessageRow = {
  id: string;
  body: string;
  createdAt: Date;
  senderId: string;
  system: boolean;
  imagePath: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  sender?: { handle: string; displayName: string; avatarUrl: string | null } | null;
};

export function toChatMessage(m: MessageRow, viewerId: string): ChatMessage {
  return {
    id: m.id,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    mine: m.senderId === viewerId,
    system: m.system,
    sender: m.sender ? { handle: m.sender.handle, displayName: m.sender.displayName, avatarUrl: m.sender.avatarUrl } : null,
    image: m.imagePath ? { url: `/api/messages/image/${m.id}`, width: m.imageWidth ?? 800, height: m.imageHeight ?? 600 } : null,
  };
}

const messageInclude = { sender: { select: { handle: true, displayName: true, avatarUrl: true } } } as const;

/** Ключ личного диалога: одна пара игроков — один диалог. */
export function directKey(a: string, b: string) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export async function findUserByHandle(handle: string) {
  const u = await db.user.findUnique({ where: { handle: handle.toLowerCase() }, select: userSelect });
  return u ? toChatUser(u) : null;
}

/** Блокировки между двумя пользователями в обе стороны. */
export async function blockState(viewerId: string, peerId: string) {
  const rows = await db.userBlock.findMany({
    where: { OR: [{ blockerId: viewerId, blockedId: peerId }, { blockerId: peerId, blockedId: viewerId }] },
    select: { blockerId: true },
  });
  return { iBlocked: rows.some((r) => r.blockerId === viewerId), blockedMe: rows.some((r) => r.blockerId === peerId) };
}

/** Почему нельзя написать игроку лично или пригласить его в группу (null — можно). */
export async function contactBlocker(senderId: string, peer: ChatUser, context: "direct" | "invite" = "direct"): Promise<string | null> {
  const who = context === "invite" ? `${peer.displayName}: ` : "";
  if (peer.id === senderId) return context === "invite" ? null : "Нельзя написать самому себе";
  if (peer.banned) return `${who}игрок заблокирован администрацией`;
  const b = await blockState(senderId, peer.id);
  if (b.iBlocked) return context === "invite" ? `${who}вы заблокировали этого игрока` : "Вы заблокировали этого игрока. Разблокируйте, чтобы написать.";
  if (b.blockedMe) return context === "invite" ? `${who}игрок ограничил контакт с вами` : "Игрок ограничил отправку ему сообщений";
  if (!peer.allowMessages) return context === "invite" ? `${who}игрок закрыл личные сообщения` : "Игрок закрыл личные сообщения";
  return null;
}

export async function findDirect(viewerId: string, peerId: string) {
  return db.conversation.findUnique({ where: { directKey: directKey(viewerId, peerId) }, select: { id: true } });
}

/** Беседа с участниками — только если viewer в ней состоит. */
export async function getConversationFor(conversationId: string, viewerId: string) {
  if (!/^[a-z0-9]{20,40}$/.test(conversationId)) return null;
  const c = await db.conversation.findFirst({
    where: { id: conversationId, participants: { some: { userId: viewerId } } },
    include: { participants: { orderBy: { joinedAt: "asc" }, include: { user: { select: userSelect } } } },
  });
  if (!c) return null;
  const members = c.participants.map((p) => ({ ...toChatUser(p.user), joinedAt: p.joinedAt }));
  const peer = c.kind === "DIRECT" ? (members.find((m) => m.id !== viewerId) ?? null) : null;
  return { id: c.id, kind: c.kind, title: c.title, ownerId: c.ownerId, members, peer };
}

export type ConversationView = NonNullable<Awaited<ReturnType<typeof getConversationFor>>>;

export function conversationTitle(c: { kind: string; title: string | null; peer: ChatUser | null }) {
  if (c.kind === "GROUP") return c.title || "Группа";
  return c.peer?.displayName ?? "Удалённый игрок";
}

/** Последние сообщения (старые сверху) или только новые после метки времени. */
export async function loadMessages(conversationId: string, viewerId: string, opts: { after?: Date } = {}) {
  if (opts.after) {
    const rows = await db.directMessage.findMany({
      where: { conversationId, createdAt: { gt: opts.after } },
      orderBy: { createdAt: "asc" },
      take: PAGE_SIZE,
      include: messageInclude,
    });
    return rows.map((m) => toChatMessage(m, viewerId));
  }
  const rows = await db.directMessage.findMany({ where: { conversationId }, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, include: messageInclude });
  return rows.reverse().map((m) => toChatMessage(m, viewerId));
}

export async function markRead(conversationId: string, viewerId: string) {
  await db.conversationParticipant.updateMany({ where: { conversationId, userId: viewerId }, data: { lastReadAt: new Date() } });
}

function isUnread(lastReadAt: Date | null, lastMessageAt: Date, lastSenderId: string | undefined, viewerId: string) {
  if (!lastSenderId || lastSenderId === viewerId) return false;
  return !lastReadAt || lastReadAt < lastMessageAt;
}

/** Список бесед для страницы «Сообщения». */
export async function listConversations(viewerId: string) {
  const rows = await db.conversationParticipant.findMany({
    where: { userId: viewerId, conversation: { OR: [{ kind: "GROUP" }, { messages: { some: {} } }] } },
    orderBy: { conversation: { lastMessageAt: "desc" } },
    take: 100,
    include: {
      conversation: {
        include: {
          participants: { take: 4, orderBy: { joinedAt: "asc" }, include: { user: { select: userSelect } } },
          _count: { select: { participants: true } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, include: messageInclude },
        },
      },
    },
  });
  return rows.map(({ conversation: c, lastReadAt }) => {
    const others = c.participants.filter((p) => p.userId !== viewerId).map((p) => toChatUser(p.user));
    const peer = c.kind === "DIRECT" ? (others[0] ?? null) : null;
    const last = c.messages[0];
    return {
      id: c.id,
      kind: c.kind,
      title: conversationTitle({ kind: c.kind, title: c.title, peer }),
      peer,
      avatars: others.slice(0, 3),
      memberCount: c._count.participants,
      lastMessage: last
        ? {
            text: last.body || (last.imagePath ? "📷 Фото" : ""),
            mine: last.senderId === viewerId,
            system: last.system,
            senderName: last.sender?.displayName ?? null,
            createdAt: last.createdAt,
          }
        : null,
      unread: isUnread(lastReadAt, c.lastMessageAt, last?.senderId, viewerId),
    };
  });
}

/** Сколько бесед с непрочитанными сообщениями (значок в шапке). */
export async function countUnread(viewerId: string) {
  const rows = await db.conversationParticipant.findMany({
    where: { userId: viewerId },
    select: {
      lastReadAt: true,
      conversation: { select: { lastMessageAt: true, messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true } } } },
    },
    take: 200,
  });
  return rows.filter((r) => isUnread(r.lastReadAt, r.conversation.lastMessageAt, r.conversation.messages[0]?.senderId, viewerId)).length;
}

/** Служебная строка в беседе («… приглашает в группу»). */
export async function systemMessage(conversationId: string, actorId: string, text: string) {
  const now = new Date();
  await db.$transaction([
    db.directMessage.create({ data: { conversationId, senderId: actorId, body: text.slice(0, MESSAGE_MAX), system: true, createdAt: now } }),
    db.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
  ]);
}

/** Поиск игроков для приглашения в группу. */
export async function searchPlayers(viewerId: string, q: string) {
  const query = q.trim().replace(/^@/, "");
  if (query.length < 2) return [];
  const rows = await db.user.findMany({
    where: {
      id: { not: viewerId },
      bannedAt: null,
      OR: [{ handle: { contains: query.toLowerCase() } }, { displayName: { contains: query, mode: "insensitive" } }],
    },
    select: userSelect,
    orderBy: { displayName: "asc" },
    take: 8,
  });
  return rows.map(toChatUser);
}
