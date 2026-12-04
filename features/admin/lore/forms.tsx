"use client";

import { useState } from "react";
import { AdminForm } from "@/components/admin/admin-form";
import { ImageField } from "@/components/admin/image-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { LORE_CATEGORY_LABELS, RARITY_LABELS } from "@/lib/labels";
import type { ActionState } from "@/types";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;
type Lore = {
  title: string; slug: string; summary: string; content: string; category: string; coverUrl: string | null; eraLabel: string | null;
  sortOrder: number; unlockFlagId: string | null; published: boolean;
  character: { epithet: string | null; affiliation: string | null; status: string | null; firstSeen: string | null } | null;
  artifact: { rarity: string; origin: string | null; power: string | null; location: string | null } | null;
};

export function LoreForm({ action, article, flags, canSecret }: { action: Act; article?: Lore; flags: { id: string; key: string; title: string }[]; canSecret: boolean }) {
  const [category, setCategory] = useState(article?.category ?? "WORLD_HISTORY");
  return (
    <AdminForm action={action}>
      {(s) => (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Field label="Название" name="title" errors={s.fieldErrors?.title}>
              <Input id="title" name="title" defaultValue={article?.title} />
            </Field>
            <Field label="Адрес (ЧПУ)" name="slug" errors={s.fieldErrors?.slug} hint="Пусто — из названия">
              <Input id="slug" name="slug" defaultValue={article?.slug} />
            </Field>
            <Field label="Краткое описание" name="summary" errors={s.fieldErrors?.summary}>
              <Textarea id="summary" name="summary" rows={3} defaultValue={article?.summary} />
            </Field>
            <MarkdownEditor name="content" label="Текст статьи" defaultValue={article?.content} errors={s.fieldErrors?.content} />

            {category === "CHARACTERS" && (
              <fieldset className="grid gap-4 rounded-xl border border-line p-5 sm:grid-cols-2">
                <legend className="px-2 text-sm font-semibold text-ink">Досье персонажа</legend>
                <Field label="Прозвище" name="epithet"><Input name="epithet" defaultValue={article?.character?.epithet ?? ""} /></Field>
                <Field label="Принадлежность" name="affiliation"><Input name="affiliation" defaultValue={article?.character?.affiliation ?? ""} /></Field>
                <Field label="Статус" name="characterStatus"><Input name="characterStatus" defaultValue={article?.character?.status ?? ""} /></Field>
                <Field label="Первое появление" name="firstSeen"><Input name="firstSeen" defaultValue={article?.character?.firstSeen ?? ""} /></Field>
              </fieldset>
            )}
            {category === "ARTIFACTS" && (
              <fieldset className="grid gap-4 rounded-xl border border-line p-5 sm:grid-cols-2">
                <legend className="px-2 text-sm font-semibold text-ink">Свойства артефакта</legend>
                <Field label="Редкость" name="rarity">
                  <Select name="rarity" defaultValue={article?.artifact?.rarity ?? "RARE"}>
                    {Object.entries(RARITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </Field>
                <Field label="Происхождение" name="origin"><Input name="origin" defaultValue={article?.artifact?.origin ?? ""} /></Field>
                <Field label="Сила" name="power"><Input name="power" defaultValue={article?.artifact?.power ?? ""} /></Field>
                <Field label="Где искать" name="location"><Input name="location" defaultValue={article?.artifact?.location ?? ""} /></Field>
              </fieldset>
            )}
          </div>
          <div className="space-y-6">
            <Field label="Раздел" name="category">
              <Select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(LORE_CATEGORY_LABELS).filter(([k]) => canSecret || k !== "SECRET" || category === "SECRET").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Скрыто до события" name="unlockFlagId" hint={canSecret ? "Материал откроется игрокам с этим сюжетным флагом" : "Требуется разрешение lore.secret"}>
              <Select id="unlockFlagId" name="unlockFlagId" defaultValue={article?.unlockFlagId ?? ""} disabled={!canSecret}>
                <option value="">— публичный материал —</option>
                {flags.map((f) => <option key={f.id} value={f.id}>{f.title} ({f.key})</option>)}
              </Select>
            </Field>
            {!canSecret && article?.unlockFlagId && <input type="hidden" name="unlockFlagId" value={article.unlockFlagId} />}
            <Field label="Эпоха / подпись" name="eraLabel"><Input name="eraLabel" defaultValue={article?.eraLabel ?? ""} /></Field>
            <Field label="Порядок" name="sortOrder"><Input name="sortOrder" type="number" defaultValue={article?.sortOrder ?? 0} /></Field>
            <ImageField name="coverUrl" label="Обложка" defaultValue={article?.coverUrl} errors={s.fieldErrors?.coverUrl} />
            <Checkbox name="published" defaultChecked={article?.published ?? false} label="Опубликовано" />
            <SubmitButton className="w-full">Сохранить</SubmitButton>
          </div>
        </div>
      )}
    </AdminForm>
  );
}

export function StoryFlagForm({ action }: { action: Act }) {
  return (
    <AdminForm action={action} className="grid gap-4 sm:grid-cols-[180px_1fr]">
      {(s) => (
        <>
          <Field label="Ключ" name="key" errors={s.fieldErrors?.key} hint="Как в плагине: s1.rift_sealed"><Input name="key" /></Field>
          <Field label="Название" name="title" errors={s.fieldErrors?.title}><Input name="title" /></Field>
          <Field label="Описание" name="description" className="sm:col-span-2"><Input name="description" /></Field>
          <div><SubmitButton size="sm">Создать флаг</SubmitButton></div>
        </>
      )}
    </AdminForm>
  );
}
