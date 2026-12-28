import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";
import { LORE_CATEGORY_SLUGS } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [news, seasons, lore, docs, players] = await Promise.all([
    db.news.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.season.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    // Секретные материалы в карту сайта не попадают
    db.loreArticle.findMany({ where: { published: true, unlockFlagId: null }, select: { slug: true, updatedAt: true } }),
    db.docPage.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.user.findMany({ where: { profilePublic: true, bannedAt: null }, select: { handle: true, updatedAt: true }, take: 5000 }),
  ]);
  const staticPages = ["", "/server", "/mods", "/seasons", "/lore", "/news", "/docs", "/players", "/protocol"].map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.8 }));
  return [
    ...staticPages,
    ...Object.keys(LORE_CATEGORY_SLUGS).filter((s) => s !== "secret").map((s) => ({ url: `${base}/lore/category/${s}`, priority: 0.6 })),
    ...news.map((n) => ({ url: `${base}/news/${n.slug}`, lastModified: n.updatedAt, priority: 0.7 })),
    ...seasons.map((s) => ({ url: `${base}/seasons/${s.slug}`, lastModified: s.updatedAt, priority: 0.8 })),
    ...lore.map((l) => ({ url: `${base}/lore/${l.slug}`, lastModified: l.updatedAt, priority: 0.6 })),
    ...docs.map((d) => ({ url: `${base}/docs/${d.slug}`, lastModified: d.updatedAt, priority: 0.5 })),
    ...players.map((u) => ({ url: `${base}/players/${u.handle}`, lastModified: u.updatedAt, priority: 0.3 })),
  ];
}
