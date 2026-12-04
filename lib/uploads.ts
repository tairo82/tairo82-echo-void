import "server-only";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { generateToken } from "@/lib/auth/crypto";

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif"]);
const MAX_PIXELS = 40_000_000;

export class UploadError extends Error {}

export type UploadKind = "cover" | "avatar" | "gallery" | "branding";

const PRESETS: Record<UploadKind, { width: number; height?: number; fit: "inside" | "cover" }> = {
  cover: { width: 2000, fit: "inside" },
  gallery: { width: 2400, fit: "inside" },
  branding: { width: 2400, fit: "inside" },
  avatar: { width: 256, height: 256, fit: "cover" },
};

/**
 * Безопасная загрузка изображения:
 *  1) ограничение размера; 2) определение формата по содержимому (не по расширению/MIME клиента);
 *  3) запрет SVG и прочих форматов; 4) перекодирование в WebP — удаляет EXIF и любые внедрённые данные;
 *  5) случайное имя файла, хранение вне public/.
 */
export async function saveImage(file: File, uploaderId: string, kind: UploadKind) {
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Файл не выбран");
  if (file.size > env.uploadMaxBytes) throw new UploadError(`Файл больше ${Math.round(env.uploadMaxBytes / 1048576)} МБ`);

  const input = Buffer.from(await file.arrayBuffer());
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw new UploadError("Файл не является изображением");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw new UploadError("Допустимы JPEG, PNG, WebP, GIF, AVIF");

  const preset = PRESETS[kind];
  const { data, info } = await sharp(input, { limitInputPixels: MAX_PIXELS, animated: false })
    .rotate()
    .resize({ width: preset.width, height: preset.height, fit: preset.fit, withoutEnlargement: kind !== "avatar" })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });

  const month = new Date().toISOString().slice(0, 7);
  const name = `${generateToken(12).replace(/[^a-zA-Z0-9]/g, "").toLowerCase()}.webp`;
  const rel = `${month}/${name}`;
  const dir = path.resolve(env.uploadDir, month);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), data, { mode: 0o644 });

  await db.mediaFile.create({
    data: { path: rel, mimeType: "image/webp", width: info.width, height: info.height, sizeBytes: info.size, uploaderId },
  });
  return `/media/${rel}`;
}

/** Строгая проверка пути для отдачи файла (защита от path traversal). */
export function resolveMediaPath(segments: string[]) {
  if (segments.length !== 2) return null;
  const [month, name] = segments;
  if (!/^\d{4}-\d{2}$/.test(month!) || !/^[a-z0-9]{8,40}\.webp$/.test(name!)) return null;
  const root = path.resolve(env.uploadDir);
  const full = path.resolve(root, month!, name!);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}
