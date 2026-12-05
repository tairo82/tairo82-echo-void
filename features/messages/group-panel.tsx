"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Crown, LogOut, Pencil, UserMinus, UserPlus, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { addMembersAction, leaveGroupAction, removeMemberAction, renameGroupAction } from "./actions";
import { PlayerPicker, type PickedPlayer } from "./player-picker";

type Member = { handle: string; displayName: string; avatarUrl: string | null; isOwner: boolean; isMe: boolean };

export function GroupPanel({ conversationId, title, members, isOwner, max }: { conversationId: string; title: string; members: Member[]; isOwner: boolean; max: number }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [renaming, setRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState(title);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<PickedPlayer[]>([]);

  const run = (fn: () => Promise<{ error?: string; ok?: boolean } | void>, done?: () => void, okText?: string) =>
    start(async () => {
      const r = await fn();
      if (r && r.error) return toast(r.error, "error");
      done?.();
      if (okText) toast(okText, "success");
      router.refresh();
    });

  const free = max - members.length;

  return (
    <aside className="panel space-y-5 p-4 sm:p-5" aria-label="Участники группы">
      <div>
        {renaming ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => renameGroupAction(conversationId, newTitle), () => setRenaming(false));
            }}
          >
            <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={60} aria-label="Название группы" autoFocus />
            <Button type="submit" size="sm" disabled={pending || !newTitle.trim()} className="h-11">
              ОК
            </Button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Users className="size-4 text-rift-300" /> Участники · {members.length}
            </p>
            {isOwner && (
              <button type="button" onClick={() => setRenaming(true)} className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink">
                <Pencil className="size-3.5" /> Переименовать
              </button>
            )}
          </div>
        )}
      </div>

      <ul className="space-y-1">
        {members.map((m) => (
          <li key={m.handle} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
            <a href={`/players/${m.handle}`} className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-90">
              <Avatar src={m.avatarUrl} name={m.displayName} size={32} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate text-sm text-ink">
                  {m.displayName}
                  {m.isMe && <span className="text-ink-faint">(вы)</span>}
                  {m.isOwner && <Crown className="size-3.5 shrink-0 text-amber-300" aria-label="Владелец группы" />}
                </span>
                <span className="block truncate text-xs text-ink-muted">@{m.handle}</span>
              </span>
            </a>
            {isOwner && !m.isMe && (
              <button
                type="button"
                disabled={pending}
                onClick={() => confirm(`Исключить ${m.displayName} из группы?`) && run(() => removeMemberAction(conversationId, m.handle))}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-faint hover:bg-white/5 hover:text-danger"
                aria-label={`Исключить ${m.displayName}`}
                title="Исключить"
              >
                <UserMinus className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOwner &&
        (adding ? (
          <div className="space-y-3 border-t border-line pt-4">
            <PlayerPicker value={picked} onChange={setPicked} exclude={members.map((m) => m.handle)} max={Math.max(0, free)} autoFocus />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={pending || !picked.length}
                onClick={() =>
                  run(
                    () => addMembersAction(conversationId, picked.map((p) => p.handle)),
                    () => {
                      setPicked([]);
                      setAdding(false);
                    },
                    "Игроки добавлены",
                  )
                }
              >
                Добавить{picked.length ? ` (${picked.length})` : ""}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => (setAdding(false), setPicked([]))}>
                Отмена
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="secondary" className="w-full" disabled={free <= 0} onClick={() => setAdding(true)}>
            <UserPlus className="size-4" /> {free > 0 ? "Пригласить игроков" : `Максимум ${max} участников`}
          </Button>
        ))}

      <button
        type="button"
        disabled={pending}
        onClick={() =>
          confirm(isOwner && members.length > 1 ? "Покинуть группу? Владельцем станет самый давний участник." : "Покинуть группу?") &&
          run(() => leaveGroupAction(conversationId))
        }
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-sm text-ink-muted hover:bg-danger/10 hover:text-danger"
      >
        <LogOut className="size-4" /> Покинуть группу
      </button>
    </aside>
  );
}
