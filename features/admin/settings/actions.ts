"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fieldErrors, formToObject, settingsSchema } from "@/lib/validation/content";
import { invalidateServerStatus } from "@/lib/minecraft/status";
import { guard } from "../shared";
import type { ActionState } from "@/types";

export async function saveSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return guard(async () => {
    const user = await assertPermission("settings.manage");
    const parsed = settingsSchema.safeParse(formToObject(fd, ["statusEnabled", "registrationOpen", "serverLaunched"]));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const before = await db.serverSettings.findUnique({ where: { id: 1 } });
    await db.serverSettings.upsert({ where: { id: 1 }, update: parsed.data, create: { id: 1, ...parsed.data } });
    const changed = Object.keys(parsed.data).filter((k) => before && (before as Record<string, unknown>)[k] !== (parsed.data as Record<string, unknown>)[k]);
    await audit({ actorId: user.id, action: "settings.update", entityType: "ServerSettings", entityId: "1", details: { changed } });
    invalidateServerStatus();
    revalidatePath("/", "layout");
    return { ok: true, message: "Настройки сохранены" };
  });
}
