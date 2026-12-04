"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fieldErrors, formToObject, seasonEventSchema, seasonSchema } from "@/lib/validation/content";
import { slugify } from "@/lib/utils";
import { guard } from "../shared";
import type { ActionState } from "@/types";

function revalidateSeasons(slug?: string) {
  revalidatePath("/");
  revalidatePath("/seasons");
  if (slug) revalidatePath(`/seasons/${slug}`);
}

export async function saveSeasonAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    const parsed = seasonSchema.safeParse(formToObject(fd, ["published"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const d = parsed.data;
    if (d.startDate && d.endDate && d.endDate < d.startDate) return { fieldErrors: { endDate: ["Дата завершения раньше даты начала"] } };
    const data = { ...d, slug: d.slug || `season-${d.number}-${slugify(d.title)}` };
    if (id) {
      await db.season.update({ where: { id }, data });
      await audit({ actorId: user.id, action: "season.update", entityType: "Season", entityId: id, details: { title: d.title, status: d.status } });
      revalidateSeasons(data.slug);
      return { ok: true, message: "Сезон сохранён" };
    }
    const s = await db.season.create({ data });
    await audit({ actorId: user.id, action: "season.create", entityType: "Season", entityId: s.id, details: { title: d.title } });
    revalidateSeasons();
    redirect(`/admin/seasons/${s.id}`);
  });
}

export async function deleteSeasonAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    const s = await db.season.delete({ where: { id } });
    await audit({ actorId: user.id, action: "season.delete", entityType: "Season", entityId: id, details: { title: s.title } });
    revalidateSeasons();
    return { ok: true, message: "Сезон удалён" };
  });
}

export async function addSeasonEventAction(seasonId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    const parsed = seasonEventSchema.safeParse(formToObject(fd));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const e = await db.seasonEvent.create({ data: { ...parsed.data, seasonId } });
    await audit({ actorId: user.id, action: "season.event.create", entityType: "SeasonEvent", entityId: e.id, details: { title: e.title } });
    const s = await db.season.findUnique({ where: { id: seasonId }, select: { slug: true } });
    revalidateSeasons(s?.slug);
    revalidatePath(`/admin/seasons/${seasonId}`);
    return { ok: true, message: "Событие добавлено" };
  });
}

export async function deleteSeasonEventAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    const e = await db.seasonEvent.delete({ where: { id }, include: { season: { select: { slug: true } } } });
    await audit({ actorId: user.id, action: "season.event.delete", entityType: "SeasonEvent", entityId: id, details: { title: e.title } });
    revalidateSeasons(e.season.slug);
    return { ok: true, message: "Событие удалено" };
  });
}

export async function addSeasonImageAction(seasonId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    const url = String(fd.get("url") || "").trim();
    const caption = String(fd.get("caption") || "").trim().slice(0, 200) || null;
    if (!url || !(url.startsWith("/") || url.startsWith("https://")) || url.length > 500) return { fieldErrors: { url: ["Загрузите изображение или укажите ссылку"] } };
    const max = await db.seasonImage.aggregate({ where: { seasonId }, _max: { sortOrder: true } });
    const img = await db.seasonImage.create({ data: { seasonId, url, caption, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    await audit({ actorId: user.id, action: "season.gallery.add", entityType: "SeasonImage", entityId: img.id });
    revalidatePath(`/admin/seasons/${seasonId}`);
    revalidateSeasons();
    return { ok: true, message: "Изображение добавлено" };
  });
}

export async function deleteSeasonImageAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("seasons.manage");
    await db.seasonImage.delete({ where: { id } });
    await audit({ actorId: user.id, action: "season.gallery.delete", entityType: "SeasonImage", entityId: id });
    revalidateSeasons();
    return { ok: true, message: "Изображение удалено" };
  });
}
