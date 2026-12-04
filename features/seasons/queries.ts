import "server-only";
import { db } from "@/lib/db";

export function listSeasons() {
  return db.season.findMany({ where: { published: true }, orderBy: { number: "asc" }, include: { _count: { select: { events: true } } } });
}

export async function getCurrentSeason() {
  return (
    (await db.season.findFirst({ where: { published: true, status: "ACTIVE" }, orderBy: { number: "desc" }, include: { events: { orderBy: { date: "desc" }, take: 4 } } })) ??
    (await db.season.findFirst({ where: { published: true, status: "UPCOMING" }, orderBy: { number: "asc" }, include: { events: { orderBy: { date: "desc" }, take: 4 } } }))
  );
}

export function getSeasonBySlug(slug: string) {
  return db.season.findFirst({
    where: { slug, published: true },
    include: {
      events: { orderBy: { date: "asc" } },
      gallery: { orderBy: { sortOrder: "asc" } },
      news: { where: { published: true }, orderBy: { publishedAt: "desc" }, take: 12 },
      achievements: { orderBy: { rarity: "desc" } },
    },
  });
}
