import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };

async function font() {
  const dir = path.join(process.cwd(), "node_modules/@fontsource/unbounded/files");
  const [cyr, lat] = await Promise.all([readFile(path.join(dir, "unbounded-cyrillic-700-normal.woff")), readFile(path.join(dir, "unbounded-latin-700-normal.woff"))]);
  return [
    { name: "Unbounded", data: lat, weight: 700 as const, style: "normal" as const },
    { name: "Unbounded Cyr", data: cyr, weight: 700 as const, style: "normal" as const },
  ];
}

/** Динамическая Open Graph-картинка в фирменном стиле. */
export async function renderOg(title: string, eyebrow = "Minecraft · Сюжетное выживание") {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", background: "radial-gradient(ellipse at 50% 40%, #3b1f7a 0%, #0b0a16 55%, #040408 100%)", color: "#fff", fontFamily: "Unbounded, Unbounded Cyr", position: "relative" }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: 590, width: 3, background: "linear-gradient(180deg, transparent, #d8c8ff, transparent)", transform: "rotate(12deg)", opacity: 0.6 }} />
        <div style={{ position: "absolute", width: 520, height: 520, borderRadius: 9999, border: "2px solid rgba(182,156,255,0.25)" }} />
        <div style={{ fontSize: 22, letterSpacing: 8, color: "#b69cff", textTransform: "uppercase", marginBottom: 28 }}>{eyebrow}</div>
        <div style={{ fontSize: title.length > 24 ? 64 : 88, textAlign: "center", maxWidth: 1000, lineHeight: 1.05, background: "linear-gradient(180deg, #ffffff, #b69cff)", backgroundClip: "text", color: "transparent" }}>{title}</div>
        <div style={{ position: "absolute", bottom: 40, fontSize: 20, color: "#a3a1b8", letterSpacing: 6 }}>ЭХО ПУСТОТЫ</div>
      </div>
    ),
    { ...OG_SIZE, fonts: await font() },
  );
}
