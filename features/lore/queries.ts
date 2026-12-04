import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import type { LoreCategory } from "@/lib/generated/prisma/client";

/** Набор сюжетных флагов пользователя; персонал с lore.secret видит всё. */
async function accessContext(user: CurrentUser | null) {
  if (!user) return { all: false, flags: new Set<string>() };
  if (user.permissions.has("lore.secret") || user.permissions.has("lore.manage")) return { all: true, flags: new Set<string>() };
  const rows = await db.userStoryFlag.findMany({ where: { userId: user.id }, select: { flagId: true } });
  return { all: false, flags: new Set(rows.map((r) => r.flagId)) };
}

export type LoreCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: LoreCategory;
  coverUrl: string | null;
  eraLabel: string | null;
  locked: boolean;
  lockHint: string | null;
  isSecret: boolean;
};

export async function listLore(user: CurrentUser | null, opts: { category?: LoreCategory; q?: string } = {}): Promise<LoreCard[]> {
  const ctx = await accessContext(user);
  const q = opts.q?.trim().slice(0, 100);
  const rows = await db.loreArticle.findMany({
    where: {
      published: true,
      ...(opts.category ? { category: opts.category } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { summary: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    include: { unlockFlag: { select: { title: true } } },
  });
  return rows.map((a) => {
    const locked = !!a.unlockFlagId && !ctx.all && !ctx.flags.has(a.unlockFlagId);
    return {
      id: a.id,
      slug: a.slug,
      // Название и описание закрытых материалов не раскрываются
      title: locked ? "Засекреченная запись" : a.title,
      summary: locked ? "Материал откроется после участия в сюжетном событии на сервере." : a.summary,
      category: a.category,
      coverUrl: a.coverUrl,
      eraLabel: a.eraLabel,
      locked,
      lockHint: locked ? (a.unlockFlag?.title ?? null) : null,
      isSecret: !!a.unlockFlagId,
    };
  });
}

export async function getLoreArticle(user: CurrentUser | null, slug: string) {
  const a = await db.loreArticle.findFirst({
    where: { slug, published: true },
    include: { character: true, artifact: true, unlockFlag: true },
  });
  if (!a) return null;
  const ctx = await accessContext(user);
  const locked = !!a.unlockFlagId && !ctx.all && !ctx.flags.has(a.unlockFlagId);
  return { article: a, locked };
}

export async function loreCategoryCounts() {
  const rows = await db.loreArticle.groupBy({ by: ["category"], where: { published: true }, _count: true });
  return new Map(rows.map((r) => [r.category, r._count]));
}
