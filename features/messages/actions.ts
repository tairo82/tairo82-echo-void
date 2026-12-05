"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS, formatRetry } from "@/lib/rate-limit";
import { savePrivateImage, UploadError } from "@/lib/uploads";
import { logger } from "@/lib/logger";
import {
  contactBlocker,
  directKey,
  findDirect,
  findUserByHandle,
  getConversationFor,
  GROUP_MAX_MEMBERS,
  GROUP_TITLE_MAX,
  MESSAGE_MAX,
  systemMessage,
  toChatMessage,
  type ChatMessage,
  type ChatUser,
} from "./service";

export type SendState = { ok?: boolean; error?: string; message?: ChatMessage; conversationId?: string; nonce?: number };
export type GroupState = { error?: string; fieldErrors?: Record<string, string[] | undefined> };
type Result = { ok?: boolean; error?: string };

const bodySchema = z
  .string()
  .transform((s) => s.replace(/\r\n/g, "\n").trim())
  .pipe(z.string().max(MESSAGE_MAX, `Максимум ${MESSAGE_MAX} символов`));

const titleSchema = z.string().trim().min(1, "Введите название группы").max(GROUP_TITLE_MAX, `Максимум ${GROUP_TITLE_MAX} символов`);

const handlesSchema = z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/)).max(GROUP_MAX_MEMBERS);

function attachedImage(fd: FormData) {
  const f = fd.get("image");
  return f instanceof File && f.size > 0 ? f : null;
}

/**
 * Отправка сообщения. target — существующая беседа или ник игрока (первое сообщение в личном диалоге).
 */
export async function sendMessageAction(target: { conversationId?: string; handle?: string }, _: SendState, fd: FormData): Promise<SendState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Войдите, чтобы отправлять сообщения" };

  const parsed = bodySchema.safeParse(fd.get("body") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Некорректное сообщение" };
  const image = attachedImage(fd);
  if (!parsed.data && !image) return { error: "Напишите сообщение или прикрепите фото" };

  const rl = rateLimit(`dm:${user.id}`, LIMITS.message.limit, LIMITS.message.windowMs);
  if (!rl.ok) return { error: `Слишком часто. Подождите ${formatRetry(rl.retryAfterSec)}` };

  // Определяем беседу и право писать в неё
  let conversationId: string | null = null;
  let created = false;
  if (target.conversationId) {
    const c = await getConversationFor(target.conversationId, user.id);
    if (!c) return { error: "Беседа не найдена" };
    if (c.kind === "DIRECT") {
      if (!c.peer) return { error: "Собеседник удалил аккаунт" };
      const blocked = await contactBlocker(user.id, c.peer);
      if (blocked) return { error: blocked };
    }
    conversationId = c.id;
  } else if (target.handle) {
    const peer = await findUserByHandle(target.handle);
    if (!peer) return { error: "Игрок не найден" };
    const blocked = await contactBlocker(user.id, peer);
    if (blocked) return { error: blocked };
    const existing = await findDirect(user.id, peer.id);
    if (existing) conversationId = existing.id;
    else {
      const rlNew = rateLimit(`dm-new:${user.id}`, LIMITS.newConversation.limit, LIMITS.newConversation.windowMs);
      if (!rlNew.ok) return { error: `Слишком много новых диалогов. Повторите через ${formatRetry(rlNew.retryAfterSec)}` };
      const c = await db.conversation.upsert({
        where: { directKey: directKey(user.id, peer.id) },
        update: {},
        create: { kind: "DIRECT", directKey: directKey(user.id, peer.id), participants: { create: [{ userId: user.id }, { userId: peer.id }] } },
      });
      conversationId = c.id;
      created = true;
    }
  }
  if (!conversationId) return { error: "Беседа не найдена" };

  // Фото: проверка, перекодирование, приватное хранение
  let img: { path: string; width: number; height: number } | null = null;
  if (image) {
    const rlUp = rateLimit(`upload:${user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
    if (!rlUp.ok) return { error: `Слишком много фото. Повторите через ${formatRetry(rlUp.retryAfterSec)}` };
    try {
      img = await savePrivateImage(image, user.id);
    } catch (e) {
      return { error: e instanceof UploadError ? e.message : "Не удалось загрузить фото" };
    }
  }

  const now = new Date();
  const [msg] = await db.$transaction([
    db.directMessage.create({
      data: {
        conversationId,
        senderId: user.id,
        body: parsed.data,
        imagePath: img?.path,
        imageWidth: img?.width,
        imageHeight: img?.height,
        createdAt: now,
      },
      include: { sender: { select: { handle: true, displayName: true, avatarUrl: true } } },
    }),
    db.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    db.conversationParticipant.updateMany({ where: { conversationId, userId: user.id }, data: { lastReadAt: now } }),
  ]);
  logger.info("dm.sent", { conversationId, image: !!img });
  revalidatePath("/account/messages");
  return { ok: true, message: toChatMessage(msg, user.id), conversationId: created || target.handle ? conversationId : undefined, nonce: Date.now() };
}

/** Заблокировать или разблокировать игрока. */
export async function toggleBlockAction(handle: string): Promise<Result & { blocked?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Требуется вход" };
  const peer = await findUserByHandle(handle);
  if (!peer || peer.id === user.id) return { error: "Игрок не найден" };
  const key = { blockerId_blockedId: { blockerId: user.id, blockedId: peer.id } };
  const existing = await db.userBlock.findUnique({ where: key });
  if (existing) await db.userBlock.delete({ where: key });
  else await db.userBlock.create({ data: { blockerId: user.id, blockedId: peer.id } });
  revalidatePath("/account/messages", "layout");
  return { ok: true, blocked: !existing };
}

/** Проверка списка приглашаемых: существуют, не заблокированы, принимают сообщения. */
async function resolveInvitees(actorId: string, handles: string[]) {
  const unique = [...new Set(handles)];
  const users: ChatUser[] = [];
  const errors: string[] = [];
  for (const h of unique) {
    const u = await findUserByHandle(h);
    if (!u) {
      errors.push(`@${h}: игрок не найден`);
      continue;
    }
    if (u.id === actorId) continue;
    const reason = await contactBlocker(actorId, u, "invite");
    if (reason) errors.push(reason);
    else users.push(u);
  }
  return { users, errors };
}

const names = (us: { displayName: string }[]) => us.map((u) => u.displayName).join(", ");

export async function createGroupAction(_: GroupState, fd: FormData): Promise<GroupState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Требуется вход" };
  const title = titleSchema.safeParse(fd.get("title") ?? "");
  const handles = handlesSchema.safeParse(fd.getAll("members").map(String));
  if (!title.success) return { fieldErrors: { title: [title.error.issues[0]!.message] } };
  if (!handles.success || handles.data.length === 0) return { fieldErrors: { members: ["Добавьте хотя бы одного игрока"] } };
  if (handles.data.length > GROUP_MAX_MEMBERS - 1) return { fieldErrors: { members: [`В группе максимум ${GROUP_MAX_MEMBERS} участников`] } };

  const rl = rateLimit(`dm-new:${user.id}`, LIMITS.newConversation.limit, LIMITS.newConversation.windowMs);
  if (!rl.ok) return { error: `Слишком много новых бесед. Повторите через ${formatRetry(rl.retryAfterSec)}` };

  const { users, errors } = await resolveInvitees(user.id, handles.data);
  if (errors.length) return { fieldErrors: { members: errors } };
  if (!users.length) return { fieldErrors: { members: ["Добавьте хотя бы одного игрока"] } };

  const c = await db.conversation.create({
    data: {
      kind: "GROUP",
      title: title.data,
      ownerId: user.id,
      participants: { create: [{ userId: user.id, lastReadAt: new Date() }, ...users.map((u) => ({ userId: u.id }))] },
    },
  });
  await systemMessage(c.id, user.id, `${user.displayName} создаёт группу «${title.data}» и приглашает: ${names(users)}`);
  logger.info("dm.group.created", { conversationId: c.id, members: users.length + 1 });
  revalidatePath("/account/messages");
  redirect(`/account/messages/${c.id}`);
}

/** Группа, которой управляет текущий пользователь (только создатель/владелец). */
async function ownedGroup(conversationId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Требуется вход" } as const;
  const c = await getConversationFor(conversationId, user.id);
  if (!c || c.kind !== "GROUP") return { error: "Группа не найдена" } as const;
  if (c.ownerId !== user.id) return { error: "Только владелец группы может это сделать" } as const;
  return { user, c } as const;
}

export async function addMembersAction(conversationId: string, handles: string[]): Promise<Result> {
  const g = await ownedGroup(conversationId);
  if ("error" in g) return { error: g.error };
  const parsed = handlesSchema.safeParse(handles);
  if (!parsed.success || !parsed.data.length) return { error: "Выберите игроков" };
  const present = new Set(g.c.members.map((m) => m.handle));
  const fresh = parsed.data.filter((h) => !present.has(h));
  if (!fresh.length) return { error: "Эти игроки уже в группе" };
  if (g.c.members.length + fresh.length > GROUP_MAX_MEMBERS) return { error: `В группе максимум ${GROUP_MAX_MEMBERS} участников` };
  const { users, errors } = await resolveInvitees(g.user.id, fresh);
  if (errors.length) return { error: errors.join("; ") };
  await db.conversationParticipant.createMany({ data: users.map((u) => ({ conversationId, userId: u.id })), skipDuplicates: true });
  await systemMessage(conversationId, g.user.id, `${g.user.displayName} приглашает в группу: ${names(users)}`);
  revalidatePath(`/account/messages/${conversationId}`);
  return { ok: true };
}

export async function removeMemberAction(conversationId: string, handle: string): Promise<Result> {
  const g = await ownedGroup(conversationId);
  if ("error" in g) return { error: g.error };
  const member = g.c.members.find((m) => m.handle === handle);
  if (!member) return { error: "Игрок не состоит в группе" };
  if (member.id === g.user.id) return { error: "Чтобы выйти, нажмите «Покинуть группу»" };
  await db.conversationParticipant.delete({ where: { conversationId_userId: { conversationId, userId: member.id } } });
  await systemMessage(conversationId, g.user.id, `${g.user.displayName} исключает из группы: ${member.displayName}`);
  revalidatePath(`/account/messages/${conversationId}`);
  return { ok: true };
}

export async function renameGroupAction(conversationId: string, rawTitle: string): Promise<Result> {
  const g = await ownedGroup(conversationId);
  if ("error" in g) return { error: g.error };
  const t = titleSchema.safeParse(rawTitle);
  if (!t.success) return { error: t.error.issues[0]!.message };
  if (t.data === g.c.title) return { ok: true };
  await db.conversation.update({ where: { id: conversationId }, data: { title: t.data } });
  await systemMessage(conversationId, g.user.id, `${g.user.displayName} меняет название группы на «${t.data}»`);
  revalidatePath("/account/messages", "layout");
  return { ok: true };
}

export async function leaveGroupAction(conversationId: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { error: "Требуется вход" };
  const c = await getConversationFor(conversationId, user.id);
  if (!c || c.kind !== "GROUP") return { error: "Группа не найдена" };
  await db.conversationParticipant.delete({ where: { conversationId_userId: { conversationId, userId: user.id } } });
  const rest = c.members.filter((m) => m.id !== user.id);
  if (!rest.length) {
    await db.conversation.delete({ where: { id: conversationId } });
  } else {
    await systemMessage(conversationId, user.id, `${user.displayName} покидает группу`);
    if (c.ownerId === user.id) {
      await db.conversation.update({ where: { id: conversationId }, data: { ownerId: rest[0]!.id } });
      await systemMessage(conversationId, user.id, `Новый владелец группы: ${rest[0]!.displayName}`);
    }
  }
  revalidatePath("/account/messages");
  redirect("/account/messages");
}
