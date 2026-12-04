import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { newsCategories } from "@/lib/validation/content";

export const NEWS_PAGE_SIZE = 9;

export type NewsSort = "new" | "old" | "title";

export async function listPublishedNews(opts: { q?: string; category?: string; sort?: NewsSort; page?: number }) {
  const page = Math.max(1, opts.page ?? 1);
  const where: Prisma.NewsWhereInput = { published: true, publishedAt: { lte: new Date() } };
  if (opts.category && (newsCategories as readonly string[]).includes(opts.category)) {
    where.category = opts.category as (typeof newsCategories)[number];
  }
  const q = opts.q?.trim().slice(0, 100);
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { excerpt: { contains: q, mode: "insensitive" } },
      { content: { contains: q, mode: "insensitive" } },
    ];
  }
  const orderBy: Prisma.NewsOrderByWithRelationInput[] =
    opts.sort === "old" ? [{ publishedAt: "asc" }] : opts.sort === "title" ? [{ title: "asc" }] : [{ pinned: "desc" }, { publishedAt: "desc" }];

  const [items, total] = await Promise.all([
    db.news.findMany({
      where,
      orderBy,
      skip: (page - 1) * NEWS_PAGE_SIZE,
      take: NEWS_PAGE_SIZE,
      include: { author: { select: { displayName: true, handle: true } } },
    }),
    db.news.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE)) };
}

export function getLatestNews(take = 3) {
  return db.news.findMany({
    where: { published: true, publishedAt: { lte: new Date() } },
    orderBy: [{ publishedAt: "desc" }],
    take,
    include: { author: { select: { displayName: true, handle: true } } },
  });
}

export function getPublishedNewsBySlug(slug: string) {
  return db.news.findFirst({
    where: { slug, published: true, publishedAt: { lte: new Date() } },
    include: { author: { select: { displayName: true, handle: true, avatarUrl: true } }, season: { select: { title: true, slug: true, number: true } } },
  });
}

export function getRelatedNews(id: string, category: string, take = 3) {
  return db.news.findMany({
    where: { published: true, id: { not: id }, category: category as (typeof newsCategories)[number] },
    orderBy: { publishedAt: "desc" },
    take,
    include: { author: { select: { displayName: true, handle: true } } },
  });
}
