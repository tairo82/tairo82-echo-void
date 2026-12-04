"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { ImageField } from "@/components/admin/image-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { NEWS_CATEGORY_LABELS } from "@/lib/labels";
import type { ActionState } from "@/types";

type News = { title: string; slug: string; excerpt: string; content: string; category: string; coverUrl: string | null; seasonId: string | null; pinned: boolean; published: boolean };

export function NewsForm({ action, news, seasons, canPublish }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; news?: News; seasons: { id: string; title: string; number: number }[]; canPublish: boolean }) {
  return (
    <AdminForm action={action}>
      {(s) => (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Field label="Заголовок" name="title" errors={s.fieldErrors?.title}>
              <Input id="title" name="title" defaultValue={news?.title} maxLength={160} required />
            </Field>
            <Field label="Адрес (ЧПУ)" name="slug" errors={s.fieldErrors?.slug} hint="Оставьте пустым — сформируется из заголовка">
              <Input id="slug" name="slug" defaultValue={news?.slug} maxLength={80} />
            </Field>
            <Field label="Краткое описание" name="excerpt" errors={s.fieldErrors?.excerpt}>
              <Textarea id="excerpt" name="excerpt" defaultValue={news?.excerpt} maxLength={400} rows={3} />
            </Field>
            <MarkdownEditor name="content" label="Полный текст" defaultValue={news?.content} errors={s.fieldErrors?.content} />
          </div>
          <div className="space-y-6">
            <Field label="Категория" name="category" errors={s.fieldErrors?.category}>
              <Select id="category" name="category" defaultValue={news?.category ?? "PROJECT"}>
                {Object.entries(NEWS_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>
            <Field label="Сезон" name="seasonId">
              <Select id="seasonId" name="seasonId" defaultValue={news?.seasonId ?? ""}>
                <option value="">— без привязки —</option>
                {seasons.map((x) => (
                  <option key={x.id} value={x.id}>Сезон {x.number}: {x.title}</option>
                ))}
              </Select>
            </Field>
            <ImageField name="coverUrl" label="Обложка" defaultValue={news?.coverUrl} errors={s.fieldErrors?.coverUrl} />
            <div className="space-y-3 rounded-xl border border-line p-4">
              <Checkbox name="published" defaultChecked={news?.published} disabled={!canPublish} label={canPublish ? "Опубликовано" : "Публикация недоступна для вашей роли"} />
              <Checkbox name="pinned" defaultChecked={news?.pinned} label="Закрепить вверху ленты" />
            </div>
            <SubmitButton className="w-full">Сохранить</SubmitButton>
          </div>
        </div>
      )}
    </AdminForm>
  );
}
