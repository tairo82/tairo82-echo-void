import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listConversations } from "@/features/messages/service";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { cn, truncate } from "@/lib/utils";
import { LocalTime } from "@/features/messages/local-time";

export const metadata: Metadata = { title: "Сообщения" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await requireUser("/account/messages");
  const conversations = await listConversations(user.id);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-ink">Личные сообщения</h2>
          <p className="mt-1 text-sm text-ink-muted">Чтобы начать диалог, откройте профиль игрока и нажмите «Написать».</p>
        </div>
        <ButtonLink href="/players" variant="secondary" size="sm">
          Найти игрока
        </ButtonLink>
      </div>

      {conversations.length === 0 ? (
        <EmptyState icon={<MessagesSquare className="size-6" />} title="Диалогов пока нет" description="Здесь появятся ваши переписки с другими игроками." />
      ) : (
        <ul className="panel divide-y divide-line overflow-hidden">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`/account/messages/${c.peer.handle}`} className={cn("flex items-center gap-4 px-4 py-4 transition hover:bg-white/[0.03] sm:px-5", c.unread && "bg-rift-500/[0.06]")}>
                <Avatar src={c.peer.avatarUrl} name={c.peer.displayName} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={cn("truncate text-ink", c.unread ? "font-semibold" : "font-medium")}>{c.peer.displayName}</p>
                    {c.lastMessage && <LocalTime iso={c.lastMessage.createdAt.toISOString()} className="shrink-0 text-xs text-ink-faint" />}
                  </div>
                  {c.lastMessage && (
                    <p className={cn("mt-0.5 truncate text-sm", c.unread ? "text-ink" : "text-ink-muted")}>
                      {c.lastMessage.mine && <span className="text-ink-faint">Вы: </span>}
                      {truncate(c.lastMessage.body.replace(/\s+/g, " "), 120)}
                    </p>
                  )}
                </div>
                {c.unread && <span className="size-2.5 shrink-0 rounded-full bg-rift-400 shadow-[0_0_10px] shadow-rift-400/70" aria-label="Есть непрочитанные" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
