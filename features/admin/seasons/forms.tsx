"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { ImageField } from "@/components/admin/image-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { SEASON_EVENT_KIND_LABELS, SEASON_STATUS_LABELS } from "@/lib/labels";
import { toDateInput } from "@/lib/utils";
import type { ActionState } from "@/types";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;
type Season = {
  number: number; title: string; subtitle: string | null; slug: string; description: string; storyline: string; mechanics: string;
  status: string; startDate: Date | null; endDate: Date | null; coverUrl: string | null; accentColor: string; published: boolean;
};

export function SeasonForm({ action, season, nextNumber }: { action: Act; season?: Season; nextNumber?: number }) {
  return (
    <AdminForm action={action}>
      {(s) => (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-[120px_1fr]">
              <Field label="Номер" name="number" errors={s.fieldErrors?.number}>
                <Input id="number" name="number" type="number" min={1} max={99} defaultValue={season?.number ?? nextNumber} />
              </Field>
              <Field label="Название" name="title" errors={s.fieldErrors?.title}>
                <Input id="title" name="title" defaultValue={season?.title} />
              </Field>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Подзаголовок" name="subtitle" hint="Например: Сезон II">
                <Input id="subtitle" name="subtitle" defaultValue={season?.subtitle ?? ""} />
              </Field>
              <Field label="Адрес (ЧПУ)" name="slug" errors={s.fieldErrors?.slug} hint="Пусто — сформируется автоматически">
                <Input id="slug" name="slug" defaultValue={season?.slug} />
              </Field>
            </div>
            <Field label="Описание" name="description" errors={s.fieldErrors?.description}>
              <Textarea id="description" name="description" rows={4} defaultValue={season?.description} />
            </Field>
            <MarkdownEditor name="storyline" label="Основная сюжетная линия" defaultValue={season?.storyline} errors={s.fieldErrors?.storyline} />
            <MarkdownEditor name="mechanics" label="Уникальные механики" defaultValue={season?.mechanics} rows={10} errors={s.fieldErrors?.mechanics} />
          </div>
          <div className="space-y-6">
            <Field label="Статус" name="status">
              <Select id="status" name="status" defaultValue={season?.status ?? "UPCOMING"}>
                {Object.entries(SEASON_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>
            <Field label="Дата начала" name="startDate" errors={s.fieldErrors?.startDate}>
              <Input id="startDate" name="startDate" type="date" defaultValue={toDateInput(season?.startDate)} />
            </Field>
            <Field label="Дата завершения" name="endDate" errors={s.fieldErrors?.endDate}>
              <Input id="endDate" name="endDate" type="date" defaultValue={toDateInput(season?.endDate)} />
            </Field>
            <Field label="Цвет акцента" name="accentColor" errors={s.fieldErrors?.accentColor}>
              <Input id="accentColor" name="accentColor" type="color" defaultValue={season?.accentColor ?? "#8b5cf6"} className="h-11 p-1" />
            </Field>
            <ImageField name="coverUrl" label="Обложка" defaultValue={season?.coverUrl} errors={s.fieldErrors?.coverUrl} />
            <Checkbox name="published" defaultChecked={season?.published ?? true} label="Показывать на сайте" />
            <SubmitButton className="w-full">Сохранить сезон</SubmitButton>
          </div>
        </div>
      )}
    </AdminForm>
  );
}

export function SeasonEventForm({ action }: { action: Act }) {
  return (
    <AdminForm action={action} className="space-y-4">
      {(s) => (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_160px_170px]">
            <Field label="Название события" name="title" errors={s.fieldErrors?.title}>
              <Input id="ev-title" name="title" />
            </Field>
            <Field label="Тип" name="kind">
              <Select name="kind" defaultValue="STORY">
                {Object.entries(SEASON_EVENT_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>
            <Field label="Дата" name="date" errors={s.fieldErrors?.date}>
              <Input name="date" type="date" />
            </Field>
          </div>
          <Field label="Описание" name="description" errors={s.fieldErrors?.description}>
            <Textarea name="description" rows={2} />
          </Field>
          <SubmitButton size="sm">Добавить в хронологию</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}

export function SeasonImageForm({ action }: { action: Act }) {
  return (
    <AdminForm action={action} className="space-y-4">
      {(s) => (
        <>
          <ImageField name="url" label="Изображение" kind="gallery" errors={s.fieldErrors?.url} />
          <Field label="Подпись" name="caption">
            <Input name="caption" maxLength={200} />
          </Field>
          <SubmitButton size="sm">Добавить в галерею</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}
