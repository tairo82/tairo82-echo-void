import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { blockState, contactBlocker, findDirect, findUserByHandle } from "@/features/messages/service";
import { ChatThread } from "@/features/messages/chat-thread";
import { ChatHeader } from "@/features/messages/chat-header";

export const metadata: Metadata = { title: "Новый диалог" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string }> };

/** Открыть личный диалог с игроком: существующий или пустой до первого сообщения. */
export default async function DirectToPage({ params }: Props) {
  const { handle } = await params;
  const user = await requireUser(`/account/messages/to/${handle}`);
  const peer = await findUserByHandle(handle);
  if (!peer || peer.id === user.id) notFound();

  const existing = await findDirect(user.id, peer.id);
  if (existing) redirect(`/account/messages/${existing.id}`);

  const [blocks, reason] = await Promise.all([blockState(user.id, peer.id), contactBlocker(user.id, peer)]);
  return (
    <div className="mx-auto max-w-3xl" data-chat-root>
      <ChatHeader peer={peer} />
      <ChatThread
        conversationId={null}
        dmHandle={peer.handle}
        isGroup={false}
        title={peer.displayName}
        initial={[]}
        iBlocked={blocks.iBlocked}
        sendDisabledReason={blocks.iBlocked ? null : reason}
      />
    </div>
  );
}
