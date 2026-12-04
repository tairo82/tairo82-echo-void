"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission, can } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fieldErrors, formToObject, loreSchema, storyFlagSchema } from "@/lib/validation/content";
import { slugify } from "@/lib/utils";
import { guard } from "../shared";
import type { ActionState } from "@/types";

function revalidateLore(slug?: string) {
  revalidatePath("/lore", "layout");
  if (slug) revalidatePath(`/lore/${slug}`);
}

export async function saveLoreAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("lore.manage");
    const parsed = loreSchema.safeParse(formToObject(fd, ["published"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const d = parsed.data;
    const existing = id ? await db.loreArticle.findUnique({ where: { id } }) : null;
    if (id && !existing) return { error: "Запись не найдена" };

    // Секретные материалы — отдельное разрешение
    const touchesSecret = !!d.unlockFlagId || !!existing?.unlockFlagId || d.category === "SECRET";
    if (touchesSecret && !can(user, "lore.secret")) return { error: "Управление секретными материалами доступно только с разрешением lore.secret" };

    const base = {
      title: d.title,
      slug: d.slug || slugify(d.title) || `lore-${Date.now()}`,
      summary: d.summary,
      content: d.content,
      category: d.category,
      coverUrl: d.coverUrl,
      eraLabel: d.eraLabel,
      sortOrder: d.sortOrder,
      unlockFlagId: d.unlockFlagId,
      published: d.published,
    };
    const character = d.category === "CHARACTERS" ? { epithet: d.epithet || null, affiliation: d.affiliation || null, status: d.characterStatus || null, firstSeen: d.firstSeen || null } : null;
    const artifact = d.category === "ARTIFACTS" ? { rarity: d.rarity ?? "RARE", origin: d.origin || null, power: d.power || null, location: d.location || null } : null;

    const article = existing ? await db.loreArticle.update({ where: { id: existing.id }, data: base }) : await db.loreArticle.create({ data: base });
    if (character) await db.character.upsert({ where: { articleId: article.id }, update: character, create: { articleId: article.id, ...character } });
    else await db.character.deleteMany({ where: { articleId: article.id } });
    if (artifact) await db.artifact.upsert({ where: { articleId: article.id }, update: artifact, create: { articleId: article.id, ...artifact } });
    else await db.artifact.deleteMany({ where: { articleId: article.id } });

    await audit({ actorId: user.id, action: existing ? "lore.update" : "lore.create", entityType: "LoreArticle", entityId: article.id, details: { title: d.title, category: d.category, secret: !!d.unlockFlagId } });
    revalidateLore(article.slug);
    if (!existing) redirect(`/admin/lore/${article.id}`);
    return { ok: true, message: "Запись сохранена" };
  });
}

export async function deleteLoreAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("lore.manage");
    const a = await db.loreArticle.findUniqueOrThrow({ where: { id } });
    if (a.unlockFlagId && !can(user, "lore.secret")) return { error: "Недостаточно прав для удаления секретного материала" };
    await db.loreArticle.delete({ where: { id } });
    await audit({ actorId: user.id, action: "lore.delete", entityType: "LoreArticle", entityId: id, details: { title: a.title } });
    revalidateLore();
    return { ok: true, message: "Запись удалена" };
  });
}

export async function saveStoryFlagAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("lore.secret");
    const parsed = storyFlagSchema.safeParse(formToObject(fd));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const f = await db.storyFlag.create({ data: parsed.data });
    await audit({ actorId: user.id, action: "storyflag.create", entityType: "StoryFlag", entityId: f.id, details: { key: f.key } });
    revalidatePath("/admin/story-flags");
    return { ok: true, message: "Сюжетный флаг создан" };
  });
}

export async function deleteStoryFlagAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("lore.secret");
    // Связанные секретные материалы снимаются с публикации, чтобы не стать публичными
    const hidden = await db.loreArticle.updateMany({ where: { unlockFlagId: id }, data: { published: false } });
    const f = await db.storyFlag.delete({ where: { id } });
    await audit({ actorId: user.id, action: "storyflag.delete", entityType: "StoryFlag", entityId: id, details: { key: f.key, unpublished: hidden.count } });
    revalidatePath("/admin/story-flags");
    revalidateLore();
    return { ok: true, message: `Флаг удалён. Снято с публикации материалов: ${hidden.count}` };
  });
}
