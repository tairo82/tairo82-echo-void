import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { Providers } from "./providers";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME} — Minecraft-сервер приключений и тайн`, template: `%s — ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["Minecraft", "сервер Minecraft", "RPG сервер", "сюжетный сервер", "Эхо Пустоты", "майнкрафт приключения"],
  openGraph: { siteName: SITE_NAME, locale: "ru_RU", type: "website" },
  alternates: { canonical: "/", languages: { "ru-RU": "/" } },
};

export const viewport: Viewport = {
  themeColor: "#040408",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" dir="ltr">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
