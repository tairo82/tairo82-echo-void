import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { blockState, contactBlocker, conversationTitle, findUserByHandle, getConversationFor, GROUP_MAX_MEMBERS, loadMessages, markRead } from "@/features/messages/service";
import { ChatThread } from "@/features/messages/chat-thread";
import { ChatHeader } from "@/features/messages/chat-header";
import { GroupPanel } from "@/features/messages/group-panel";

export const metadata: Metadata = { title: "Сообщения" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ConversationPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/account/messages/${id}`);
  const c = await getConversationFor(id, user.id);
  if (!c) {
    // Старые ссылки вида /account/messages/<ник>
    const byHandle = /^[a-z0-9_]{3,32}$/i.test(id) ? await findUserByHandle(id) : null;
    if (byHandle) redirect(`/account/messages/to/${byHandle.handle}`);
    notFound();
  }

  const messages = await loadMessages(c.id, user.id);
  await markRead(c.id, user.id);
  const title = conversationTitle(c);

  if (c.kind === "GROUP") {
    const others = c.members.filter((m) => m.id !== user.id);
    const panel = (
      <GroupPanel
        conversationId={c.id}
        title={c.title ?? ""}
        isOwner={c.ownerId === user.id}
        max={GROUP_MAX_MEMBERS}
        members={c.members.map((m) => ({ handle: m.handle, displayName: m.displayName, avatarUrl: m.avatarUrl, isOwner: m.id === c.ownerId, isMe: m.id === user.id }))}
      />
    );
    return (
      <div className="mx-auto max-w-5xl" data-chat-root>
        <ChatHeader group={{ title, avatars: others, memberCount: c.members.length }} />
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <ChatThread key={c.id} conversationId={c.id} isGroup title={title} initial={messages} sendDisabledReason={null} iBlocked={false} />
          <details className="group lg:hidden">
            <summary className="panel cursor-pointer list-none px-4 py-3 text-sm text-ink-muted marker:hidden">Участники и настройки группы</summary>
            <div className="mt-2">
              {panel}
            </div>
          </details>
          <div className="hidden lg:block">
            {panel}
          </div>
        </div>
      </div>
    );

  }

  const peer = c.peer;
  const blocks = peer ? await blockState(user.id, peer.id) : { iBlocked: false, blockedMe: false };
  const reason = peer ? await contactBlocker(user.id, peer) : "Собеседник удалил аккаунт";
  return (
    <div className="mx-auto max-w-3xl" data-chat-root>
      <ChatHeader peer={peer} />
      <ChatThread
        key={c.id}
        conversationId={c.id}
        dmHandle={peer?.handle}
        isGroup={false}
        title={title}
        initial={messages}
        iBlocked={blocks.iBlocked}
        sendDisabledReason={blocks.iBlocked ? null : reason}
      />
    </div>
  );
}
