"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { achievementSchema, fieldErrors, formToObject } from "@/lib/validation/content";
import { guard } from "../shared";
import type { ActionState } from "@/types";

export async function saveAchievementAction(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("achievements.manage");
    const parsed = achievementSchema.safeParse(formToObject(fd, ["hidden"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const a = id ? await db.achievement.update({ where: { id }, data: parsed.data }) : await db.achievement.create({ data: parsed.data });
    await audit({ actorId: user.id, action: id ? "achievement.update" : "achievement.create", entityType: "Achievement", entityId: a.id, details: { key: a.key } });
    revalidatePath("/admin/achievements");
    return { ok: true, message: id ? "Достижение сохранено" : "Достижение создано" };
  });
}

export async function deleteAchievementAction(id: string): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("achievements.manage");
    const a = await db.achievement.delete({ where: { id } });
    await audit({ actorId: user.id, action: "achievement.delete", entityType: "Achievement", entityId: id, details: { key: a.key } });
    return { ok: true, message: "Достижение удалено" };
  });
}
