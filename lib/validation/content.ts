import { z } from "zod";
import { parseMoscowInput } from "@/lib/launch";

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\/[^\s]+$/i.test(v), "Ссылка должна начинаться с https:// или /")
  .transform((v) => (v === "" ? null : v));

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$|^$/, "Адрес: латиница, цифры и дефисы");

const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v ? new Date(v) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), "Некорректная дата");

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const newsCategories = ["PROJECT", "UPDATE", "EVENT", "STORY", "ANNOUNCEMENT", "CONTEST"] as const;
export const loreCategories = ["WORLD_HISTORY", "CIVILIZATIONS", "CHARACTERS", "RIFTS", "ARTIFACTS", "ORGANIZATIONS", "MYSTERIES", "TIMELINE", "SECRET"] as const;
export const rarities = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"] as const;
export const seasonStatuses = ["UPCOMING", "ACTIVE", "FINISHED"] as const;
export const docCategories = ["RULES", "GUIDES", "LEGAL", "HELP"] as const;
export const achievementCategories = ["STORY", "EXPLORATION", "COMBAT", "COMMUNITY", "EVENT", "SPECIAL"] as const;
export const seasonEventKinds = ["STORY", "EVENT", "UPDATE", "MILESTONE"] as const;

export const newsSchema = z.object({
  title: z.string().trim().min(3, "Минимум 3 символа").max(160),
  slug,
  excerpt: z.string().trim().min(10, "Минимум 10 символов").max(400),
  content: z.string().trim().min(10, "Текст слишком короткий").max(100_000),
  category: z.enum(newsCategories),
  coverUrl: optionalUrl,
  seasonId: z.string().trim().max(40).transform((v) => v || null),
  pinned: bool,
  published: bool,
});

export const seasonSchema = z.object({
  number: z.coerce.number().int().min(1).max(99),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(200).transform((v) => v || null),
  slug,
  description: z.string().trim().min(10).max(2000),
  storyline: z.string().trim().max(100_000),
  mechanics: z.string().trim().max(100_000),
  status: z.enum(seasonStatuses),
  startDate: optionalDate,
  endDate: optionalDate,
  coverUrl: optionalUrl,
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Цвет в формате #RRGGBB"),
  published: bool,
});

export const seasonEventSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(4000),
  kind: z.enum(seasonEventKinds),
  date: z.string().min(1, "Укажите дату").transform((v) => new Date(v)).refine((d) => !Number.isNaN(d.getTime()), "Некорректная дата"),
});

export const loreSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug,
  summary: z.string().trim().min(10).max(600),
  content: z.string().trim().min(10).max(100_000),
  category: z.enum(loreCategories),
  coverUrl: optionalUrl,
  eraLabel: z.string().trim().max(80).transform((v) => v || null),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  unlockFlagId: z.string().trim().max(40).transform((v) => v || null),
  published: bool,
  // Поля персонажа
  epithet: z.string().trim().max(120).optional(),
  affiliation: z.string().trim().max(120).optional(),
  characterStatus: z.string().trim().max(60).optional(),
  firstSeen: z.string().trim().max(120).optional(),
  // Поля артефакта
  rarity: z.enum(rarities).optional(),
  origin: z.string().trim().max(160).optional(),
  power: z.string().trim().max(300).optional(),
  location: z.string().trim().max(160).optional(),
});

export const storyFlagSchema = z.object({
  key: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,64}$/, "Ключ: латиница, цифры, _ . -"),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).transform((v) => v || null),
});

export const achievementSchema = z.object({
  key: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,64}$/, "Ключ: латиница, цифры, _ . -"),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  icon: z.string().trim().regex(/^[a-z-]{2,40}$/).default("sparkles"),
  rarity: z.enum(rarities),
  category: z.enum(achievementCategories),
  hidden: bool,
  seasonId: z.string().trim().max(40).transform((v) => v || null),
});

export const docSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug,
  summary: z.string().trim().min(5).max(400),
  content: z.string().trim().min(10).max(200_000),
  category: z.enum(docCategories),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  published: bool,
});

export const faqSchema = z.object({
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(2).max(4000),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  showOnHome: bool,
  published: bool,
});

export const settingsSchema = z.object({
  projectName: z.string().trim().min(2).max(60),
  tagline: z.string().trim().min(2).max(240),
  serverAddress: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(253)
    .regex(/^[a-z0-9.-]+$/, "Адрес: домен или IP без порта"),
  serverPort: z.coerce.number().int().min(1).max(65535),
  minecraftVersion: z.string().trim().min(1).max(40),
  statusEnabled: bool,
  registrationOpen: bool,
  serverLaunched: bool,
  launchDate: z
    .string()
    .transform(parseMoscowInput)
    .refine((d) => d === null || !Number.isNaN(d.getTime()), "Некорректные дата и время"),
  discordUrl: optionalUrl,
  telegramUrl: optionalUrl,
  youtubeUrl: optionalUrl,
  vkUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  logoUrl: optionalUrl,
  heroImageUrl: optionalUrl,
  ogImageUrl: optionalUrl,
  festiveMode: z.enum(["auto", "on", "off"]).default("auto"),
  festiveGreeting: z.string().trim().min(2, "Минимум 2 символа").max(200, "Максимум 200 символов"),
});

/** FormData → объект (поля чекбоксов отсутствуют, если не отмечены). */
export function formToObject(fd: FormData, checkboxes: string[] = []) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (typeof v === "string") obj[k] = v;
  }
  for (const c of checkboxes) obj[c] = fd.get(c) === "on";
  return obj;
}

export function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}
