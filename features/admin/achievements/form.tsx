"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { ACHIEVEMENT_CATEGORY_LABELS, RARITY_LABELS } from "@/lib/labels";
import type { ActionState } from "@/types";

type A = { key: string; title: string; description: string; icon: string; rarity: string; category: string; hidden: boolean; seasonId: string | null };

export function AchievementForm({ action, a, seasons }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; a?: A; seasons: { id: string; number: number; title: string }[] }) {
  return (
    <AdminForm action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(s) => (
        <>
          <Field label="Ключ (как в плагине)" name="key" errors={s.fieldErrors?.key}><Input name="key" defaultValue={a?.key} /></Field>
          <Field label="Название" name="title" errors={s.fieldErrors?.title}><Input name="title" defaultValue={a?.title} /></Field>
          <Field label="Иконка (lucide)" name="icon" errors={s.fieldErrors?.icon} hint="Например: sparkles, swords, crown"><Input name="icon" defaultValue={a?.icon ?? "sparkles"} /></Field>
          <Field label="Описание" name="description" errors={s.fieldErrors?.description} className="sm:col-span-2 lg:col-span-3"><Textarea name="description" rows={2} defaultValue={a?.description} /></Field>
          <Field label="Редкость" name="rarity"><Select name="rarity" defaultValue={a?.rarity ?? "COMMON"}>{Object.entries(RARITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Категория" name="category"><Select name="category" defaultValue={a?.category ?? "EXPLORATION"}>{Object.entries(ACHIEVEMENT_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Сезон" name="seasonId"><Select name="seasonId" defaultValue={a?.seasonId ?? ""}><option value="">— вне сезона —</option>{seasons.map((x) => <option key={x.id} value={x.id}>Сезон {x.number}: {x.title}</option>)}</Select></Field>
          <Checkbox name="hidden" defaultChecked={a?.hidden} label="Скрытое (условие не показывается до получения)" className="sm:col-span-2" />
          <div className="sm:col-span-2 lg:col-span-3"><SubmitButton>{a ? "Сохранить" : "Создать достижение"}</SubmitButton></div>
        </>
      )}
    </AdminForm>
  );
}
