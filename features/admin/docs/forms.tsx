"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { DOC_CATEGORY_LABELS } from "@/lib/labels";
import type { ActionState } from "@/types";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

export function DocForm({ action, doc }: { action: Act; doc?: { title: string; slug: string; summary: string; content: string; category: string; sortOrder: number; published: boolean } }) {
  return (
    <AdminForm action={action}>
      {(s) => (
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            <Field label="Название" name="title" errors={s.fieldErrors?.title}><Input name="title" defaultValue={doc?.title} /></Field>
            <Field label="Краткое описание" name="summary" errors={s.fieldErrors?.summary}><Textarea name="summary" rows={2} defaultValue={doc?.summary} /></Field>
            <MarkdownEditor name="content" label="Текст" defaultValue={doc?.content} rows={24} errors={s.fieldErrors?.content} />
          </div>
          <div className="space-y-6">
            <Field label="Адрес (ЧПУ)" name="slug" errors={s.fieldErrors?.slug}><Input name="slug" defaultValue={doc?.slug} /></Field>
            <Field label="Категория" name="category"><Select name="category" defaultValue={doc?.category ?? "GUIDES"}>{Object.entries(DOC_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Порядок" name="sortOrder"><Input name="sortOrder" type="number" defaultValue={doc?.sortOrder ?? 0} /></Field>
            <Checkbox name="published" defaultChecked={doc?.published ?? true} label="Опубликовано" />
            <SubmitButton className="w-full">Сохранить</SubmitButton>
          </div>
        </div>
      )}
    </AdminForm>
  );
}

export function FaqForm({ action, item }: { action: Act; item?: { question: string; answer: string; sortOrder: number; showOnHome: boolean; published: boolean } }) {
  return (
    <AdminForm action={action} className="space-y-4">
      {(s) => (
        <>
          <Field label="Вопрос" name="question" errors={s.fieldErrors?.question}><Input name="question" defaultValue={item?.question} /></Field>
          <Field label="Ответ" name="answer" errors={s.fieldErrors?.answer}><Textarea name="answer" rows={3} defaultValue={item?.answer} /></Field>
          <div className="flex flex-wrap items-center gap-6">
            <Field label="Порядок" name="sortOrder" className="w-28"><Input name="sortOrder" type="number" defaultValue={item?.sortOrder ?? 0} /></Field>
            <Checkbox name="showOnHome" defaultChecked={item?.showOnHome ?? true} label="На главной" />
            <Checkbox name="published" defaultChecked={item?.published ?? true} label="Опубликовано" />
          </div>
          <SubmitButton size="sm">{item ? "Сохранить" : "Добавить вопрос"}</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}
