"use client";

import { useActionState, useState } from "react";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { createGroupAction, type GroupState } from "./actions";
import { PlayerPicker, type PickedPlayer } from "./player-picker";

export function NewGroupForm({ maxInvites }: { maxInvites: number }) {
  const [state, action] = useActionState(createGroupAction, {} as GroupState);
  const [title, setTitle] = useState("");
  const [members, setMembers] = useState<PickedPlayer[]>([]);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="panel space-y-6 p-5 sm:p-7">
      {state.error && (
        <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <Field label="Название группы" name="title" errors={fe.title} hint="До 60 символов">
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required autoComplete="off" aria-invalid={!!fe.title} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Участники</p>
        <PlayerPicker value={members} onChange={setMembers} max={maxInvites} name="members" />
        {fe.members?.length ? (
          <ul className="mt-2 space-y-1 text-sm text-danger" role="alert">
            {fe.members.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-xs text-ink-faint">Начните вводить ник. Можно пригласить до {maxInvites} игроков, позже — добавить ещё.</p>
        )}
      </div>
      <SubmitButton disabled={!title.trim() || members.length === 0} pendingText="Создаём…">
        Создать группу
      </SubmitButton>
    </form>
  );
}
