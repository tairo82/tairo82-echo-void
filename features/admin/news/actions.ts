"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission, can } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fieldErrors, formToObject, newsSchema } from "@/lib/validation/content";
import { slugify } from "@/lib/utils";
import { announceNewsToDiscord } from "@/lib/integrations/discord";
import { guard } from "../shared";
import type { ActionState } from "@/types";

function revalidateNews(slug?: string) {
  revalidatePath("/");
  revalidatePath("/news");
  if (slug) revalidatePath(`/news/${slug}`);
}

export async function saveNewsAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("news.manage");
    const parsed = newsSchema.safeParse(formToObject(fd, ["pinned", "published"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const d = parsed.data;
    const slug = d.slug || slugify(d.title) || `news-${Date.now()}`;
    // Публикация требует отдельного разрешения
    const canPublish = can(user, "news.publish");
    const existing = id ? await db.news.findUnique({ where: { id } }) : null;
    if (id && !existing) return { error: "Новость не найдена" };
    const published = canPublish ? d.published : (existing?.published ?? false);
    const publishedAt = published ? (existing?.publishedAt ?? new Date()) : existing?.publishedAt ?? null;

    const data = { title: d.title, slug, excerpt: d.excerpt, content: d.content, category: d.category, coverUrl: d.coverUrl, seasonId: d.seasonId, pinned: d.pinned, published, publishedAt };
    if (existing) {
      await db.news.update({ where: { id: existing.id }, data });
      await audit({ actorId: user.id, action: "news.update", entityType: "News", entityId: existing.id, details: { title: d.title, published } });
      if (published && !existing.published) await announceNewsToDiscord({ title: d.title, excerpt: d.excerpt, slug });
      revalidateNews(slug);
      return { ok: true, message: "Новость сохранена" };
    }
    const created = await db.news.create({ data: { ...data, authorId: user.id } });
    await audit({ actorId: user.id, action: "news.create", entityType: "News", entityId: created.id, details: { title: d.title, published } });
    if (published) await announceNewsToDiscord({ title: d.title, excerpt: d.excerpt, slug });
    revalidateNews(slug);
    redirect(`/admin/news/${created.id}?created=1`);
  });
}

export async function toggleNewsPublishedAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("news.publish");
    const n = await db.news.findUniqueOrThrow({ where: { id } });
    const published = !n.published;
    await db.news.update({ where: { id }, data: { published, publishedAt: published ? (n.publishedAt ?? new Date()) : n.publishedAt } });
    await audit({ actorId: user.id, action: published ? "news.publish" : "news.unpublish", entityType: "News", entityId: id, details: { title: n.title } });
    if (published) await announceNewsToDiscord(n);
    revalidateNews(n.slug);
    return { ok: true, message: published ? "Опубликовано" : "Снято с публикации" };
  });
}

export async function deleteNewsAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("news.delete");
    const n = await db.news.delete({ where: { id } });
    await audit({ actorId: user.id, action: "news.delete", entityType: "News", entityId: id, details: { title: n.title } });
    revalidateNews(n.slug);
    return { ok: true, message: "Новость удалена" };
  });
}
