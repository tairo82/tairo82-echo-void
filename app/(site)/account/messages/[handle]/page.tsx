import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { blockState, findPeerByHandle, getConversation, loadMessages, markRead, sendBlocker } from "@/features/messages/service";
import { ChatThread } from "@/features/messages/chat-thread";
import { Avatar } from "@/components/ui/avatar";

export const metadata: Metadata = { title: "Диалог" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string }> };

export default async function ConversationPage({ params }: Props) {
  const { handle } = await params;
  const user = await requireUser(`/account/messages/${handle}`);
  const peer = await findPeerByHandle(handle);
  if (!peer || peer.id === user.id) notFound();

  const [conversation, blocks] = await Promise.all([getConversation(user.id, peer.id), blockState(user.id, peer.id)]);
  const messages = conversation ? await loadMessages(conversation.id, user.id) : [];
  if (conversation) await markRead(conversation, user.id);
  const reason = await sendBlocker(user.id, peer);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-3">
        <Link href="/account/messages" className="grid size-9 place-items-center rounded-lg border border-line-strong text-ink-muted hover:text-ink" aria-label="Ко всем диалогам">
          <ArrowLeft className="size-4" />
        </Link>
        <Link href={`/players/${peer.handle}`} className="flex min-w-0 items-center gap-3 hover:opacity-90">
          <Avatar src={peer.avatarUrl} name={peer.displayName} size={40} />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{peer.displayName}</p>
            <p className="text-xs text-ink-muted">@{peer.handle}</p>
          </div>
        </Link>
      </div>
      <ChatThread
        handle={peer.handle}
        peerName={peer.displayName}
        initial={messages}
        iBlocked={blocks.iBlocked}
        sendDisabledReason={blocks.iBlocked ? null : reason}
      />
    </div>
  );
}
