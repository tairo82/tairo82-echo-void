import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";

const PAGE = 24;

export async function listPublicPlayers(q?: string, page = 1) {
  const term = q?.trim().slice(0, 40);
  const where: Prisma.UserWhereInput = {
    bannedAt: null,
    profilePublic: true,
    ...(term
      ? {
          OR: [
            { displayName: { contains: term, mode: "insensitive" } },
            { handle: { contains: term.toLowerCase() } },
            { minecraftProfile: { nickname: { contains: term, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "asc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        handle: true,
        displayName: true,
        avatarUrl: true,
        createdAt: true,
        role: { select: { key: true, name: true } },
        minecraftProfile: { select: { nickname: true } },
        _count: { select: { achievements: { where: { visible: true } } } },
      },
    }),
    db.user.count({ where }),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

/** Полные данные профиля. Достижения с visible=false не попадают в публичный вывод. */
export async function getProfileData(where: { handle: string } | { id: string }, includeHidden = false) {
  return db.user.findFirst({
    where: { ...where, bannedAt: null },
    select: {
      id: true,
      handle: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      profilePublic: true,
      createdAt: true,
      role: { select: { key: true, name: true, priority: true } },
      minecraftProfile: { include: { statistics: true } },
      achievements: {
        where: includeHidden ? {} : { visible: true },
        orderBy: { grantedAt: "desc" },
        include: { achievement: true },
      },
      storyProgress: { orderBy: { unlockedAt: "desc" }, include: { flag: true } },
    },
  });
}

export type ProfileData = NonNullable<Awaited<ReturnType<typeof getProfileData>>>;
