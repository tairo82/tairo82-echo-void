import Link from "next/link";
import { ArrowRight, Compass, Flame, Map, MessagesSquare, ScrollText, Shield, Sparkles, Swords, Users, Vote, Waves } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { CountUp } from "@/components/effects/count-up";
import { SectionHeading } from "@/components/ui/section-heading";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { SeasonStatusBadge } from "@/components/ui/badge";
import { Markdown } from "@/components/ui/markdown";
import { Accordion } from "@/components/ui/accordion";
import { NewsCard } from "@/components/content/news-card";
import { roman } from "@/components/content/season-card";
import { CopyIpButton } from "@/features/server/copy-ip-button";
import { cn, formatDate } from "@/lib/utils";
import type { CommunityLink } from "@/lib/launch";
import { SEASON_EVENT_KIND_LABELS } from "@/lib/labels";

/* ── 1. О проекте ───────────────────────────────── */
export function AboutSection() {
  return (
    <section id="about" className="relative py-24 sm:py-32">
      <div className="container-void grid items-center gap-14 lg:grid-cols-2">
        <Reveal>
          <p className="eyebrow mb-5">О проекте</p>
          <h2 className="font-display text-3xl font-semibold text-ink sm:text-5xl">
            Мир, который <span className="text-glow">помнит</span>
          </h2>
          <div className="mt-8 space-y-5 text-lg leading-relaxed text-ink-muted">
            <p>
              «Эхо Пустоты» — сюжетный Minecraft-проект, где выживание становится частью большой истории. Три тысячи лет мир молчал. Теперь в
              небе раскрываются Разломы, и из них звучит нечто древнее.
            </p>
            <p>
              Каждый сезон — новая глава. Решения игроков, участие в событиях и найденные тайны определяют, как продолжится история.
            </p>
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <ButtonLink href="/lore" variant="outline">
              Энциклопедия мира <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="/docs/beginner-guide" variant="ghost">
              Руководство новичка
            </ButtonLink>
          </div>
        </Reveal>
        <Reveal delay={0.15}>
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-rift-600/15 blur-3xl" aria-hidden />
            <figure className="panel relative overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/lore/civilizations.svg" alt="Руины Ал'Таира — древнего Города Резонанса" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-void-950 to-transparent p-6 pt-20">
                <p className="font-display text-sm text-ink">Руины Ал&apos;Таира</p>
                <p className="mt-1 text-sm text-ink-muted">«Она не пуста. Она слушает. Заглушите шпили».</p>
              </figcaption>
            </figure>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 2. Почему стоит играть ─────────────────────── */
const REASONS = [
  { icon: ScrollText, title: "Живой сюжет", text: "История развивается каждую неделю. Это не декорация — это то, что происходит прямо на сервере." },
  { icon: Vote, title: "Ваши решения важны", text: "Выбор фракций и итоги событий меняют мир и определяют финал каждого сезона." },
  { icon: Users, title: "Кооператив", text: "Ритуалы запечатывания и общие события требуют слаженной командной игры." },
  { icon: Shield, title: "Честная игра", text: "Без доната, ломающего баланс. Активная модерация и понятные правила." },
];

export function WhySection() {
  return (
    <section className="relative py-24 sm:py-32">
      <div className="container-void">
        <SectionHeading eyebrow="Почему мы" title="Почему стоит играть на «Эхо Пустоты»" align="center" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((r, i) => (
            <Reveal key={r.title} delay={i * 0.08}>
              <div className="panel panel-interactive h-full p-7">
                <span className="mb-6 grid size-12 place-items-center rounded-xl border border-rift-500/30 bg-gradient-to-br from-rift-500/20 to-frost-500/10 text-rift-300">
                  <r.icon className="size-5" />
                </span>
                <h3 className="font-display text-lg text-ink">{r.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{r.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 3. Особенности сервера ─────────────────────── */
const FEATURES = [
  { icon: Waves, title: "Разломы", text: "Динамические события, которые растут и меняют ландшафт, если их не запечатать." },
  { icon: Sparkles, title: "Резонанс", text: "Шкала персонажа, открывающая особые способности рядом с Пустотой." },
  { icon: Swords, title: "Твари-отзвуки", text: "Уникальные противники с собственным поведением и слабостями." },
  { icon: Map, title: "Древние руины", text: "Подземелья Камнепевцев, руины Ал'Таира и Безмолвные Монолиты." },
  { icon: Compass, title: "Фракции", text: "Хранители или Орден Отзвука — у каждой стороны своя правда." },
  { icon: Flame, title: "Сюжетный прогресс", text: "Участие в событиях открывает скрытые материалы лора на сайте." },
];

export function FeaturesSection() {
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[120%] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgb(59_140_240/0.08),transparent_60%)]" aria-hidden />
      <div className="container-void relative">
        <SectionHeading eyebrow="Особенности" title="Что ждёт вас в мире" description="Механики, созданные специально для сюжета «Эхо Пустоты»." />
        <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08} className="bg-void-900">
              <div className="group h-full p-8 transition-colors hover:bg-void-850">
                <f.icon className="size-7 text-frost-400 transition-transform duration-500 group-hover:scale-110 group-hover:text-rift-300" />
                <h3 className="mt-6 font-display text-lg text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 4. Текущий сезон ───────────────────────────── */
type SeasonData = {
  slug: string;
  number: number;
  title: string;
  subtitle: string | null;
  description: string;
  coverUrl: string | null;
  status: string;
  startDate: Date | null;
  accentColor: string;
  events: { id: string; title: string; date: Date; kind: string }[];
} | null;

export function CurrentSeasonSection({ season, launchText }: { season: SeasonData; launchText: string | null }) {
  if (!season) return null;
  return (
    <section className="relative py-24 sm:py-32">
      <div className="container-void">
        <Reveal>
          <div className="panel relative overflow-hidden">
            <div className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={season.coverUrl || "/images/seasons/season-1.svg"} alt="" loading="lazy" className="h-full w-full object-cover opacity-50" />
              <div className="absolute inset-0 bg-gradient-to-r from-void-950 via-void-950/85 to-void-950/30" />
            </div>
            <div className="relative grid gap-10 p-7 sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:p-16">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="eyebrow">{season.status === "UPCOMING" ? "Первым откроется" : "Текущий сезон"}</p>
                  <SeasonStatusBadge status={season.status} />
                </div>
                <p className="mt-6 text-sm tracking-[0.25em] text-ink-faint uppercase">{season.subtitle ?? `Сезон ${roman(season.number)}`}</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-ink sm:text-5xl">{season.title}</h2>
                <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">{season.description}</p>
                {season.startDate ? (
                  <p className="mt-4 text-sm text-ink-faint">Старт: {formatDate(season.startDate)}</p>
                ) : (
                  season.status === "UPCOMING" && <p className="mt-4 text-sm text-ink-faint">{launchText ?? "Дата старта будет объявлена"}</p>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                  <ButtonLink href={`/seasons/${season.slug}`}>
                    Страница сезона <ArrowRight className="size-4" />
                  </ButtonLink>
                  <ButtonLink href="/seasons" variant="secondary">
                    Все сезоны
                  </ButtonLink>
                </div>
              </div>
              {season.events.length > 0 && (
                <div className="rounded-2xl border border-line bg-void-950/60 p-6 backdrop-blur">
                  <p className="mb-5 text-sm font-semibold text-ink">Последние события</p>
                  <ol className="relative space-y-5 border-l border-line-strong pl-5">
                    {season.events.map((e) => (
                      <li key={e.id} className="relative">
                        <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-rift-400 shadow-[0_0_10px_2px_rgb(139_92_246/0.6)]" />
                        <p className="text-xs text-ink-faint">
                          {formatDate(e.date)} · {SEASON_EVENT_KIND_LABELS[e.kind]}
                        </p>
                        <p className="mt-0.5 font-semibold text-ink">{e.title}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 5. Последние новости ───────────────────────── */
export function LatestNewsSection({ news }: { news: Parameters<typeof NewsCard>[0]["news"][] }) {
  return (
    <section className="py-24 sm:py-32">
      <div className="container-void">
        <SectionHeading
          eyebrow="Новости"
          title="Последние вести"
          action={
            <ButtonLink href="/news" variant="ghost">
              Все новости <ArrowRight className="size-4" />
            </ButtonLink>
          }
        />
        {news.length === 0 ? (
          <p className="text-ink-muted">Новостей пока нет.</p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {news.map((n, i) => (
              <Reveal key={n.slug} delay={i * 0.08}>
                <NewsCard news={n} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ── 6. Сюжетная история ────────────────────────── */
export function StorySection({ prologue }: { prologue: string | null }) {
  return (
    <section className="relative overflow-hidden py-28 sm:py-40">
      <div className="absolute inset-0" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/lore/rifts.svg" alt="" loading="lazy" className="h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-b from-void-950 via-void-950/60 to-void-950" />
      </div>
      <div className="container-void relative max-w-3xl text-center">
        <Reveal>
          <p className="eyebrow mb-6">Сюжетная история</p>
          <h2 className="font-display text-3xl font-semibold text-ink sm:text-5xl">«Вначале был не свет, но отзвук»</h2>
        </Reveal>
        <Reveal delay={0.15}>
          {prologue ? (
            <Markdown className="mx-auto mt-10 text-left sm:text-lg">{prologue}</Markdown>
          ) : (
            <p className="mt-10 text-lg text-ink-muted">История мира ещё пишется.</p>
          )}
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/lore/pervoe-eho">Читать с начала</ButtonLink>
            <ButtonLink href="/lore/category/timeline" variant="secondary">
              Хронология
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 7. Статистика проекта ──────────────────────── */
export function StatsSection({ stats }: { stats: { users: number; linked: number; achievementsGranted: number; loreArticles: number; riftsClosed: number; activeSeason: number | null } }) {
  const items = [
    { label: "Путников на сайте", value: stats.users },
    { label: "Привязанных аккаунтов", value: stats.linked },
    { label: "Выдано достижений", value: stats.achievementsGranted },
    { label: "Записей в энциклопедии", value: stats.loreArticles },
  ].filter((it) => it.value > 0); // нули не показываем: блок появится, когда будут данные
  if (!items.length) return null;
  const cols = items.length >= 4 ? "lg:grid-cols-4" : items.length === 3 ? "lg:grid-cols-3" : "";
  return (
    <section className="py-24 sm:py-28">
      <div className="container-void">
        <SectionHeading eyebrow="Статистика" title="Проект в цифрах" description="Данные обновляются в реальном времени из базы проекта." align="center" />
        <div className={cn("mx-auto grid gap-4", items.length === 1 ? "max-w-xs grid-cols-1" : "grid-cols-2", items.length === 2 && "max-w-2xl", cols)}>
          {items.map((it, i) => (
            <Reveal key={it.label} delay={i * 0.06}>
              <div className="panel p-6 text-center sm:p-8">
                <p className="font-display text-3xl font-semibold text-glow sm:text-5xl">
                  <CountUp value={it.value} />
                </p>
                <p className="mt-3 text-xs text-ink-muted sm:text-sm">{it.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
        {stats.activeSeason && (
          <p className="mt-6 text-center text-sm text-ink-faint">
            Идёт сезон {roman(stats.activeSeason)}
            {stats.riftsClosed > 0 && ` · запечатано Разломов: ${stats.riftsClosed}`}
          </p>
        )}
      </div>
    </section>
  );
}

/* ── 8. Discord ─────────────────────────────────── */
export function DiscordSection({ url, members }: { url: string | null; members: { total: number; online: number } | null }) {
  return (
    <section className="py-24 sm:py-28">
      <div className="container-void">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-[#5865F2]/30 bg-gradient-to-br from-[#5865F2]/15 via-void-850 to-void-850 p-8 sm:p-14">
            <div className="absolute -top-24 -right-24 size-72 rounded-full bg-[#5865F2]/20 blur-3xl" aria-hidden />
            <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <MessagesSquare className="size-9 text-[#8b95ff]" />
                <h2 className="mt-5 font-display text-2xl font-semibold text-ink sm:text-4xl">Сообщество в Discord</h2>
                <p className="mt-4 text-ink-muted">
                  Обсуждайте теории, находите команду для ритуалов, участвуйте в голосованиях за судьбу мира и первыми узнавайте о событиях.
                </p>
                {members && (
                  <p className="mt-4 text-sm text-ink-faint">
                    {new Intl.NumberFormat("ru-RU").format(members.total)} участников · {new Intl.NumberFormat("ru-RU").format(members.online)} в сети
                  </p>
                )}
              </div>
              {url ? (
                <ButtonLink href={url} size="lg" className="!bg-none !bg-[#5865F2] !shadow-[0_10px_40px_-10px_#5865F2]">
                  Присоединиться
                </ButtonLink>
              ) : (
                <p className="rounded-xl border border-line px-4 py-3 text-sm text-ink-muted">Ссылка на Discord скоро появится</p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 9. FAQ ─────────────────────────────────────── */
export function FaqSection({ items }: { items: { id: string; question: string; answer: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="py-24 sm:py-28">
      <div className="container-void grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <p className="eyebrow mb-5">FAQ</p>
          <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Частые вопросы</h2>
          <p className="mt-5 text-ink-muted">Не нашли ответ? Загляните в документацию или спросите в Discord.</p>
          <Link href="/docs/faq" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-rift-300 hover:text-rift-400">
            Все вопросы <ArrowRight className="size-4" />
          </Link>
        </Reveal>
        <Reveal delay={0.1}>
          <Accordion items={items} />
        </Reveal>
      </div>
    </section>
  );
}

/* ── 10. Финальный блок ─────────────────────────── */
export function FinalCtaSection({ address, prelaunch }: { address: string; prelaunch: { text: string; community: CommunityLink } | null }) {
  return (
    <section className="relative overflow-hidden py-32 sm:py-44">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute top-1/2 left-1/2 size-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(139_92_246/0.35),transparent)]" />
        <div className="absolute top-1/2 left-1/2 h-[140%] w-px -translate-x-1/2 -translate-y-1/2 rotate-12 bg-gradient-to-b from-transparent via-rift-300 to-transparent opacity-60 blur-[1px]" />
      </div>
      <div className="container-void relative text-center">
        <Reveal>
          <p className="eyebrow mb-6">Пустота зовёт</p>
          <h2 className="mx-auto max-w-4xl font-display text-4xl font-bold text-glow sm:text-6xl lg:text-7xl">Твоё эхо ещё не прозвучало</h2>
          <p className="mx-auto mt-8 max-w-xl text-lg text-ink-muted">
            {prelaunch
              ? `Сервер готовится к открытию. ${prelaunch.text.replace(/\.$/, "")}. Присоединяйся к сообществу, чтобы не пропустить старт.`
              : "Скопируй адрес, зайди на сервер и стань частью истории, которая пишется прямо сейчас."}
          </p>
          <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
            {prelaunch ? (
              prelaunch.community.external && (
                <a href={prelaunch.community.href} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "lg")}>
                  <Users className="size-4" /> Присоединиться к сообществу
                </a>
              )
            ) : (
              <CopyIpButton address={address} />
            )}
            <ButtonLink href="/register" size="lg">
              Создать аккаунт <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
