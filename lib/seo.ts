import type { Metadata } from "next";

export const SITE_NAME = "Эхо Пустоты";
export const SITE_DESCRIPTION =
  "Официальный сайт Minecraft-проекта «Эхо Пустоты»: сюжетное выживание, приключения и мистика. Сезоны, лор, новости, профили игроков.";

export function siteUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Метаданные страницы с Open Graph и каноническим адресом. */
export function pageMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  noindex,
}: {
  title: string;
  description?: string;
  path: string;
  image?: string | null;
  type?: "website" | "article";
  noindex?: boolean;
}): Metadata {
  const desc = description ?? SITE_DESCRIPTION;
  const img = image && !image.endsWith(".svg") ? image : "/opengraph-image";
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { title: `${title} — ${SITE_NAME}`, description: desc, url: path, type, siteName: SITE_NAME, locale: "ru_RU", images: [img] },
    twitter: { card: "summary_large_image", title, description: desc, images: [img] },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
