import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { ChatUser } from "./service";

/** Шапка переписки: назад к списку и собеседник (или название группы). */
export function ChatHeader({ peer, group }: { peer?: ChatUser | null; group?: { title: string; avatars: ChatUser[]; memberCount: number } }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Link href="/account/messages" className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong text-ink-muted hover:text-ink" aria-label="Ко всем диалогам">
        <ArrowLeft className="size-4" />
      </Link>
      {group ? (
        <div className="flex min-w-0 items-center gap-3">
          <GroupAvatar users={group.avatars} size={40} />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{group.title}</p>
            <p className="text-xs text-ink-muted">{membersLabel(group.memberCount)}</p>
          </div>
        </div>
      ) : peer ? (
        <Link href={`/players/${peer.handle}`} className="flex min-w-0 items-center gap-3 hover:opacity-90">
          <Avatar src={peer.avatarUrl} name={peer.displayName} size={40} />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{peer.displayName}</p>
            <p className="text-xs text-ink-muted">@{peer.handle}</p>
          </div>
        </Link>
      ) : (
        <p className="font-medium text-ink-muted">Удалённый игрок</p>
      )}
    </div>
  );
}

export function membersLabel(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? "участник" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "участника" : "участников";
  return `${n} ${word}`;
}

/** Две-три аватарки внахлёст для группы. */
export function GroupAvatar({ users, size }: { users: { avatarUrl: string | null; displayName: string }[]; size: number }) {
  const shown = users.slice(0, 2);
  if (shown.length < 2) return <Avatar src={shown[0]?.avatarUrl ?? null} name={shown[0]?.displayName ?? "Группа"} size={size} />;
  const small = Math.round(size * 0.72);
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }}>
      <span className="absolute top-0 left-0">
        <Avatar src={shown[0]!.avatarUrl} name={shown[0]!.displayName} size={small} />
      </span>
      <span className="absolute right-0 bottom-0 rounded-full ring-2 ring-void-950">
        <Avatar src={shown[1]!.avatarUrl} name={shown[1]!.displayName} size={small} />
      </span>
    </span>
  );
}
