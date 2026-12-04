"use server";

import { assertPermission } from "@/lib/auth/session";
import { saveImage, UploadError, type UploadKind } from "@/lib/uploads";
import { rateLimit, LIMITS, formatRetry } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export async function uploadImageAction(fd: FormData): Promise<{ url?: string; error?: string }> {
  let user;
  try {
    user = await assertPermission("media.upload");
  } catch {
    return { error: "Недостаточно прав для загрузки" };
  }
  const rl = rateLimit(`upload:${user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
  if (!rl.ok) return { error: `Слишком много загрузок. Повторите через ${formatRetry(rl.retryAfterSec)}` };
  const kindRaw = String(fd.get("kind") || "cover");
  const kind: UploadKind = (["cover", "gallery", "branding"] as const).includes(kindRaw as "cover") ? (kindRaw as UploadKind) : "cover";
  try {
    const url = await saveImage(fd.get("file") as File, user.id, kind);
    await audit({ actorId: user.id, action: "media.upload", entityType: "MediaFile", entityId: url });
    return { url };
  } catch (e) {
    return { error: e instanceof UploadError ? e.message : "Не удалось загрузить файл" };
  }
}
