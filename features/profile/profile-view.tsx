import Link from "next/link";
import { BookLock, CalendarDays, Gamepad2, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AchievementTile } from "@/components/content/achievement-badge";
import type { ProfileData } from "@/features/players/queries";
import { RARITY_LABELS, RARITY_ORDER } from "@/lib/labels";
import { formatDate, formatNumber, minutesToHours } from "@/lib/utils";

const STAT_FIELDS: [keyof NonNullable<NonNullable<ProfileData["minecraftProfile"]>["statistics"]>, string, (n: number) => string][] = [
  ["playtimeMinutes", "Время в игре", minutesToHours],
  ["riftsClosed", "Запечатано Разломов", formatNumber],
  ["questsCompleted", "Заданий выполнено", formatNumber],
  ["artifactsFound", "Артефактов найдено", formatNumber],
  ["mobKills", "Побеждено тварей", formatNumber],
  ["blocksMined", "Добыто блоков", formatNumber],
  ["blocksPlaced", "Поставлено блоков", formatNumber],
  ["deaths", "Смертей", formatNumber],
];

export function ProfileHeader({ p, children }: { p: ProfileData; children?: React.ReactNode }) {
  const staff = p.role.priority > 0;
  return (
    <header className="relative overflow-hidden border-b border-line pt-28 pb-10 sm:pt-36">
      <div className="pointer-events-none absolute -top-40 left-1/3 h-96 w-[700px] rounded-full bg-rift-600/20 blur-[120px]" aria-hidden />
      <div className="container-void relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-5">
          <div className="relative">
            <Avatar src={p.avatarUrl} name={p.displayName} size={96} className="ring-2 ring-rift-500/40" />
            {p.minecraftProfile && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://mc-heads.net/avatar/${p.minecraftProfile.uuid}/40`}
                alt=""
                width={36}
                height={36}
                className="absolute -right-1 -bottom-1 size-9 rounded-lg border-2 border-void-950"
                loading="lazy"
              />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-2xl font-bold text-ink sm:text-4xl">{p.displayName}</h1>
              {staff && <Badge tone="rift">{p.role.name}</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-muted">@{p.handle}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-rift-300" /> С нами с {formatDate(p.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gamepad2 className="size-4 text-rift-300" /> {p.minecraftProfile ? p.minecraftProfile.nickname : "Minecraft не привязан"}
              </span>
            </div>
          </div>
        </div>
        {children}
      </div>
      {p.bio && <p className="container-void relative mt-6 max-w-2xl text-ink-muted">{p.bio}</p>}
    </header>
  );
}

export function ProfileStats({ p }: { p: ProfileData }) {
  const s = p.minecraftProfile?.statistics;
  return (
    <section>
      <h2 className="mb-5 font-display text-xl text-ink">Статистика</h2>
      {!p.minecraftProfile ? (
        <EmptyState title="Статистика недоступна" description="Статистика появится после привязки Minecraft-аккаунта." />
      ) : !s ? (
        <EmptyState title="Данных пока нет" description="Статистика синхронизируется игровым сервером." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STAT_FIELDS.map(([key, label, fmt]) => (
              <div key={key} className="panel p-5">
                <p className="text-xs text-ink-faint">{label}</p>
                <p className="mt-1.5 font-display text-xl text-ink">{fmt(s[key] as number)}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-faint">Обновлено {formatDate(s.updatedAt)}</p>
        </>
      )}
    </section>
  );
}

export async function ProfileAchievements({ p, showLocked }: { p: ProfileData; showLocked?: boolean }) {
  const earnedIds = new Set(p.achievements.map((ua) => ua.achievementId));
  const all = showLocked ? await db.achievement.findMany({ orderBy: [{ rarity: "desc" }, { createdAt: "asc" }] }) : [];
  const locked = all.filter((a) => !earnedIds.has(a.id));
  const counts = RARITY_ORDER.map((r) => [r, p.achievements.filter((ua) => ua.achievement.rarity === r).length] as const).filter(([, n]) => n > 0);

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <Trophy className="size-5 text-ember" /> Достижения <span className="text-ink-faint">· {p.achievements.length}</span>
        </h2>
        {counts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {counts.map(([r, n]) => (
              <Badge key={r}>
                {RARITY_LABELS[r]}: {n}
              </Badge>
            ))}
          </div>
        )}
      </div>
      {p.achievements.length === 0 && locked.length === 0 ? (
        <EmptyState title="Достижений пока нет" description="Достижения выдаются игровым сервером за участие в событиях и исследование мира." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {p.achievements.map((ua) => (
            <AchievementTile key={ua.id} a={ua.achievement} earned grantedAt={ua.grantedAt} />
          ))}
          {locked.map((a) => (
            <AchievementTile key={a.id} a={a} earned={false} />
          ))}
        </div>
      )}
    </section>
  );
}

export async function ProfileStory({ p }: { p: ProfileData }) {
  const total = await db.storyFlag.count();
  const pct = total ? Math.round((p.storyProgress.length / total) * 100) : 0;
  return (
    <section>
      <h2 className="mb-5 flex items-center gap-2 font-display text-xl text-ink">
        <BookLock className="size-5 text-rift-300" /> Сюжетный прогресс
      </h2>
      <div className="panel p-6">
        <div className="flex items-end justify-between">
          <p className="text-sm text-ink-muted">
            Пройдено сюжетных событий: <b className="text-ink">{p.storyProgress.length}</b> из {total}
          </p>
          <p className="font-display text-2xl text-glow">{pct}%</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-void-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-rift-600 to-frost-400" style={{ width: `${pct}%` }} />
        </div>
        {p.storyProgress.length > 0 ? (
          <ul className="mt-6 space-y-3">
            {p.storyProgress.map((sp) => (
              <li key={sp.flagId} className="flex items-start justify-between gap-4 text-sm">
                <span>
                  <span className="font-semibold text-ink">{sp.flag.title}</span>
                  {sp.flag.description && <span className="block text-xs text-ink-muted">{sp.flag.description}</span>}
                </span>
                <span className="shrink-0 text-xs text-ink-faint">{formatDate(sp.unlockedAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 text-sm text-ink-muted">
            Участвуйте в сюжетных событиях на сервере — так открываются <Link href="/lore/category/secret" className="text-rift-300 underline">секретные материалы</Link>.
          </p>
        )}
      </div>
    </section>
  );
}
