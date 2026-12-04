import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock } from "lucide-react";
import { getSeasonBySlug } from "@/features/seasons/queries";
import { SeasonStatusBadge } from "@/components/ui/badge";
import { Markdown } from "@/components/ui/markdown";
import { Timeline } from "@/components/content/timeline";
import { NewsCard } from "@/components/content/news-card";
import { AchievementTile } from "@/components/content/achievement-badge";
import { roman } from "@/components/content/season-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Reveal } from "@/components/effects/reveal";
import { formatDate } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await getSeasonBySlug(slug);
  if (!s) return { title: "Сезон не найден" };
  return pageMetadata({ title: `Сезон ${roman(s.number)}: ${s.title}`, description: s.description, path: `/seasons/${s.slug}`, image: s.coverUrl });
}

const TABS = [
  ["story", "Сюжет"],
  ["mechanics", "Механики"],
  ["timeline", "Хронология"],
  ["gallery", "Галерея"],
  ["achievements", "Достижения"],
  ["news", "Архив новостей"],
] as const;

export default async function SeasonPage({ params }: Props) {
  const { slug } = await params;
  const season = await getSeasonBySlug(slug);
  if (!season) notFound();
  const upcoming = season.status === "UPCOMING";

  return (
    <article>
      <header className="relative isolate overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24">
        <div className="absolute inset-0 -z-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={season.coverUrl || `/images/seasons/season-${Math.min(season.number, 5)}.svg`} alt="" className="h-full w-full object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-void-950 via-void-950/70 to-void-950/40" />
        </div>
        <div className="container-void">
          <Link href="/seasons" className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" /> Все сезоны
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <p className="eyebrow" style={{ color: season.accentColor }}>
              {season.subtitle ?? `Сезон ${roman(season.number)}`}
            </p>
            <SeasonStatusBadge status={season.status} />
          </div>
          <h1 className="text-glow mt-4 font-display text-4xl font-bold sm:text-7xl">{season.title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-muted">{season.description}</p>
          <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div className="flex items-center gap-2 text-ink-muted">
              <CalendarDays className="size-4 text-rift-300" />
              <dt>Начало:</dt>
              <dd className="font-semibold text-ink">{season.startDate ? formatDate(season.startDate) : "будет объявлено"}</dd>
            </div>
            <div className="flex items-center gap-2 text-ink-muted">
              <Clock className="size-4 text-rift-300" />
              <dt>Завершение:</dt>
              <dd className="font-semibold text-ink">{season.endDate ? formatDate(season.endDate) : season.status === "ACTIVE" ? "сезон продолжается" : "—"}</dd>
            </div>
          </dl>
        </div>
      </header>

      {/* Навигация по разделам сезона */}
      <nav className="sticky top-16 z-30 border-y border-line bg-void-950/85 backdrop-blur-xl sm:top-18" aria-label="Разделы сезона">
        <div className="container-void flex gap-1 overflow-x-auto py-2">
          {TABS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-lg px-3.5 py-2 text-sm text-ink-muted transition hover:bg-white/5 hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>

      <div className="container-void space-y-24 py-16 sm:py-24">
        <section id="story" className="scroll-mt-36 grid gap-10 lg:grid-cols-[220px_1fr]">
          <h2 className="font-display text-2xl text-ink">Основная сюжетная линия</h2>
          <Reveal>
            <Markdown>{season.storyline}</Markdown>
          </Reveal>
        </section>

        <section id="mechanics" className="scroll-mt-36 grid gap-10 lg:grid-cols-[220px_1fr]">
          <h2 className="font-display text-2xl text-ink">Уникальные механики</h2>
          <Reveal>
            <div className="panel p-6 sm:p-8">
              <Markdown>{season.mechanics}</Markdown>
            </div>
          </Reveal>
        </section>

        <section id="timeline" className="scroll-mt-36">
          <h2 className="mb-12 font-display text-2xl text-ink">События и история развития</h2>
          {season.events.length ? (
            <Timeline events={season.events} />
          ) : (
            <EmptyState title={upcoming ? "Хронология начнётся со стартом сезона" : "Событий пока нет"} />
          )}
        </section>

        <section id="gallery" className="scroll-mt-36">
          <h2 className="mb-8 font-display text-2xl text-ink">Галерея</h2>
          {season.gallery.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {season.gallery.map((img, i) => (
                <figure key={img.id} className={`panel group overflow-hidden ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                  <a href={img.url} target="_blank" rel="noopener noreferrer" className="block h-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.caption ?? ""} loading="lazy" className="aspect-[4/3] h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  </a>
                  {img.caption && <figcaption className="px-4 py-3 text-xs text-ink-muted">{img.caption}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <EmptyState title="Галерея пока пуста" />
          )}
        </section>

        <section id="achievements" className="scroll-mt-36">
          <h2 className="mb-8 font-display text-2xl text-ink">Достижения сезона</h2>
          {season.achievements.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {season.achievements.map((a) => (
                <AchievementTile key={a.id} a={a} earned />
              ))}
            </div>
          ) : (
            <EmptyState title="Достижения сезона будут объявлены позже" />
          )}
        </section>

        <section id="news" className="scroll-mt-36">
          <h2 className="mb-8 font-display text-2xl text-ink">Архив новостей сезона</h2>
          {season.news.length ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {season.news.map((n) => (
                <NewsCard key={n.id} news={n} />
              ))}
            </div>
          ) : (
            <EmptyState title="Новостей сезона пока нет" />
          )}
        </section>
      </div>
    </article>
  );
}
