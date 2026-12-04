import "server-only";
import { db } from "@/lib/db";

/** Реальные показатели проекта из базы данных. */
export async function getProjectStats() {
  const [users, linked, achievementsGranted, loreArticles, news, activeSeason, riftsAgg] = await Promise.all([
    db.user.count({ where: { bannedAt: null } }),
    db.minecraftProfile.count(),
    db.userAchievement.count(),
    db.loreArticle.count({ where: { published: true } }),
    db.news.count({ where: { published: true } }),
    db.season.findFirst({ where: { status: "ACTIVE" }, orderBy: { number: "desc" }, select: { number: true } }),
    db.playerStatistics.aggregate({ _sum: { riftsClosed: true, playtimeMinutes: true } }),
  ]);
  return {
    users,
    linked,
    achievementsGranted,
    loreArticles,
    news,
    activeSeason: activeSeason?.number ?? null,
    riftsClosed: riftsAgg._sum.riftsClosed ?? 0,
    playtimeHours: Math.floor((riftsAgg._sum.playtimeMinutes ?? 0) / 60),
  };
}
