"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { docSchema, faqSchema, fieldErrors, formToObject } from "@/lib/validation/content";
import { slugify } from "@/lib/utils";
import { guard } from "../shared";
import type { ActionState } from "@/types";

export async function saveDocAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("docs.manage");
    const parsed = docSchema.safeParse(formToObject(fd, ["published"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const data = { ...parsed.data, slug: parsed.data.slug || slugify(parsed.data.title) };
    const doc = id ? await db.docPage.update({ where: { id }, data }) : await db.docPage.create({ data });
    await audit({ actorId: user.id, action: id ? "doc.update" : "doc.create", entityType: "DocPage", entityId: doc.id, details: { title: doc.title } });
    revalidatePath("/docs", "layout");
    revalidatePath("/server");
    if (!id) redirect(`/admin/docs/${doc.id}`);
    return { ok: true, message: "Документ сохранён" };
  });
}

export async function deleteDocAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("docs.manage");
    const d = await db.docPage.delete({ where: { id } });
    await audit({ actorId: user.id, action: "doc.delete", entityType: "DocPage", entityId: id, details: { title: d.title } });
    revalidatePath("/docs", "layout");
    return { ok: true, message: "Документ удалён" };
  });
}

export async function saveFaqAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("docs.manage");
    const parsed = faqSchema.safeParse(formToObject(fd, ["showOnHome", "published"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const f = id ? await db.faqItem.update({ where: { id }, data: parsed.data }) : await db.faqItem.create({ data: parsed.data });
    await audit({ actorId: user.id, action: id ? "faq.update" : "faq.create", entityType: "FaqItem", entityId: f.id });
    revalidatePath("/");
    revalidatePath("/server");
    revalidatePath("/admin/faq");
    return { ok: true, message: "Вопрос сохранён" };
  });
}

export async function deleteFaqAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("docs.manage");
    await db.faqItem.delete({ where: { id } });
    await audit({ actorId: user.id, action: "faq.delete", entityType: "FaqItem", entityId: id });
    revalidatePath("/");
    return { ok: true, message: "Вопрос удалён" };
  });
}
