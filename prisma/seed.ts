/**
 * Начальное заполнение БД. Идемпотентно: существующие записи НЕ перезаписываются,
 * поэтому повторный запуск безопасен и не затрёт правки администрации.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "../lib/generated/prisma/client";
import { PERMISSIONS, ROLE_DEFINITIONS } from "../lib/auth/permissions";
import { LORE, STORY_FLAGS } from "./seed-content/lore";
import { ACHIEVEMENTS, SEASONS } from "./seed-content/seasons";
import { DOCS, FAQ, NEWS } from "./seed-content/docs";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  // ── Разрешения и роли ────────────────────────────────
  for (const [key, description] of Object.entries(PERMISSIONS)) {
    await db.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
  }
  const perms = await db.permission.findMany();
  const permId = new Map(perms.map((p) => [p.key, p.id]));
  for (const r of ROLE_DEFINITIONS) {
    const role = await db.role.upsert({
      where: { key: r.key },
      update: { name: r.name, description: r.description, priority: r.priority },
      create: { key: r.key, name: r.name, description: r.description, priority: r.priority },
    });
    // Системные роли синхронизируются с кодом
    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    await db.rolePermission.createMany({ data: r.permissions.map((p) => ({ roleId: role.id, permissionId: permId.get(p)! })) });
  }
  console.log("✓ роли и разрешения");

  // ── Настройки ─────────────────────────────────────────
  await db.serverSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // ── Владелец ─────────────────────────────────────────
  const ownerEmail = process.env.SEED_OWNER_EMAIL?.toLowerCase();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD;
  if (ownerEmail && ownerPassword) {
    if (ownerPassword.length < 10) throw new Error("SEED_OWNER_PASSWORD должен быть не короче 10 символов");
    const exists = await db.user.findUnique({ where: { email: ownerEmail } });
    if (!exists) {
      const ownerRole = await db.role.findUniqueOrThrow({ where: { key: "owner" } });
      const handle = (process.env.SEED_OWNER_HANDLE || "owner").toLowerCase();
      const user = await db.user.create({
        data: {
          email: ownerEmail,
          handle,
          displayName: "Хранитель",
          emailVerifiedAt: new Date(),
          roleId: ownerRole.id,
          accounts: {
            create: {
              provider: "credentials",
              providerAccountId: ownerEmail,
              passwordHash: await hash(ownerPassword, { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 }),
            },
          },
          activities: { create: { kind: "REGISTERED", message: "Аккаунт владельца создан" } },
        },
      });
      console.log(`✓ владелец ${user.email} (/${handle})`);
    } else {
      console.log(`• владелец ${ownerEmail} уже существует`);
    }
  } else {
    console.log("• SEED_OWNER_EMAIL/SEED_OWNER_PASSWORD не заданы — владелец не создан");
  }

  // ── Сезоны ───────────────────────────────────────────
  for (const s of SEASONS) {
    const exists = await db.season.findUnique({ where: { number: s.number } });
    if (exists) continue;
    await db.season.create({
      data: {
        number: s.number,
        slug: s.slug,
        title: s.title,
        subtitle: s.subtitle,
        status: s.status as "ACTIVE",
        startDate: s.startDate ? new Date(s.startDate) : null,
        endDate: s.endDate ? new Date(s.endDate) : null,
        accentColor: s.accentColor,
        coverUrl: s.coverUrl,
        description: s.description,
        storyline: s.storyline,
        mechanics: s.mechanics,
        events: { create: s.events.map((e) => ({ title: e.title, description: e.description, kind: e.kind as "STORY", date: new Date(e.date) })) },
        gallery:
          s.number === 1
            ? {
                create: [
                  { url: "/images/seasons/season-1.svg", caption: "Разлом над Серым Перевалом", sortOrder: 1 },
                  { url: "/images/lore/rifts.svg", caption: "Шрам запечатанного Разлома", sortOrder: 2 },
                  { url: "/images/lore/civilizations.svg", caption: "Руины Ал'Таира", sortOrder: 3 },
                  { url: "/images/lore/mysteries.svg", caption: "Безмолвный Монолит", sortOrder: 4 },
                ],
              }
            : undefined,
      },
    });
  }
  console.log("✓ сезоны");
  const seasonByNumber = new Map((await db.season.findMany()).map((s) => [s.number, s.id]));

  // ── Сюжетные флаги и лор ────────────────────────────
  for (const f of STORY_FLAGS) {
    await db.storyFlag.upsert({ where: { key: f.key }, update: {}, create: f });
  }
  const flags = new Map((await db.storyFlag.findMany()).map((f) => [f.key, f.id]));
  const coverByCategory: Record<string, string> = {
    WORLD_HISTORY: "history", CIVILIZATIONS: "civilizations", CHARACTERS: "characters", RIFTS: "rifts", ARTIFACTS: "artifacts",
    ORGANIZATIONS: "organizations", MYSTERIES: "mysteries", TIMELINE: "timeline", SECRET: "secret",
  };
  for (const l of LORE) {
    const exists = await db.loreArticle.findUnique({ where: { slug: l.slug } });
    if (exists) continue;
    await db.loreArticle.create({
      data: {
        slug: l.slug,
        title: l.title,
        summary: l.summary,
        content: l.content,
        category: l.category as "WORLD_HISTORY",
        eraLabel: l.eraLabel,
        sortOrder: l.sortOrder ?? 0,
        coverUrl: `/images/lore/${coverByCategory[l.category]}.svg`,
        published: true,
        unlockFlagId: l.unlockFlag ? flags.get(l.unlockFlag) : null,
        character: l.character ? { create: l.character } : undefined,
        artifact: l.artifact ? { create: { ...l.artifact, rarity: l.artifact.rarity as "RARE" } } : undefined,
      },
    });
  }
  console.log("✓ лор");

  // ── Достижения ───────────────────────────────────────
  for (const a of ACHIEVEMENTS) {
    await db.achievement.upsert({
      where: { key: a.key },
      update: {},
      create: {
        key: a.key,
        title: a.title,
        description: a.description,
        icon: a.icon,
        rarity: a.rarity as "COMMON",
        category: a.category as "STORY",
        hidden: !!a.hidden,
        seasonId: a.season ? seasonByNumber.get(a.season) : null,
      },
    });
  }
  console.log("✓ достижения");

  // ── Новости ─────────────────────────────────────────
  const author = await db.user.findFirst({ where: { role: { key: "owner" } } });
  for (const n of NEWS) {
    const exists = await db.news.findUnique({ where: { slug: n.slug } });
    if (exists) continue;
    const at = new Date(Date.now() - n.daysAgo * 86400_000);
    await db.news.create({
      data: {
        slug: n.slug,
        title: n.title,
        excerpt: n.excerpt,
        content: n.content,
        category: n.category as "PROJECT",
        coverUrl: n.cover,
        pinned: !!n.pinned,
        published: true,
        publishedAt: at,
        createdAt: at,
        authorId: author?.id,
        seasonId: seasonByNumber.get(1),
      },
    });
  }
  console.log("✓ новости");

  // ── Документы и FAQ ─────────────────────────────────
  for (const d of DOCS) {
    await db.docPage.upsert({
      where: { slug: d.slug },
      update: {},
      create: { slug: d.slug, title: d.title, summary: d.summary, content: d.content, category: d.category as "RULES", sortOrder: d.sortOrder },
    });
  }
  if ((await db.faqItem.count()) === 0) {
    await db.faqItem.createMany({ data: FAQ.map((f) => ({ question: f.q, answer: f.a, sortOrder: f.order })) });
  }
  console.log("✓ документы и FAQ");
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
