import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { renderOg, OG_SIZE } from "@/lib/og/render";
import { getSettings } from "@/lib/settings";
import { resolveMediaPath } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "Эхо Пустоты — Minecraft-сервер приключений и тайн";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Если в настройках загружено собственное OG-изображение — используем его, иначе генерируем фирменное. */
export default async function Image() {
  const s = await getSettings();
  if (s.ogImageUrl?.startsWith("/media/")) {
    const file = resolveMediaPath(s.ogImageUrl.replace(/^\/media\//, "").split("/"));
    if (file) {
      try {
        const png = await sharp(await readFile(file)).resize(OG_SIZE.width, OG_SIZE.height, { fit: "cover" }).png().toBuffer();
        return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
      } catch {
        /* падаем на сгенерированную картинку */
      }
    }
  }
  return renderOg(s.projectName);
}
