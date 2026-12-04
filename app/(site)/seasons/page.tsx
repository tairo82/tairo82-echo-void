import type { Metadata } from "next";
import { listSeasons } from "@/features/seasons/queries";
import { PageHeader } from "@/components/ui/section-heading";
import { SeasonCard } from "@/components/content/season-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Reveal } from "@/components/effects/reveal";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Сезоны",
  description: "Пять сезонов истории «Эхо Пустоты»: сюжет, механики, события и хронология каждого сезона.",
  path: "/seasons",
});

export default async function SeasonsPage() {
  const seasons = await listSeasons();
  const active = seasons.filter((s) => s.status === "ACTIVE").length;
  const finished = seasons.filter((s) => s.status === "FINISHED").length;
  return (
    <>
      <PageHeader
        eyebrow="Летопись"
        title="Сезоны"
        description="История «Эхо Пустоты» рассказывается в пяти сезонах. Каждый — отдельная глава с собственным сюжетом, механиками и финалом, который определяют игроки."
      >
        <div className="flex flex-wrap gap-6 text-sm text-ink-muted">
          <span>Всего: <b className="text-ink">{seasons.length}</b></span>
          <span>Активных: <b className="text-success">{active}</b></span>
          <span>Завершено: <b className="text-ink">{finished}</b></span>
        </div>
      </PageHeader>
      <section className="py-16 sm:py-20">
        <div className="container-void">
          {seasons.length === 0 ? (
            <EmptyState title="Сезоны ещё не объявлены" description="Следите за новостями проекта." />
          ) : (
            <>
              {/* Шкала прогресса пяти сезонов */}
              <div className="mb-12 hidden items-center gap-2 md:flex" aria-hidden>
                {seasons.map((s) => (
                  <div key={s.id} className="flex flex-1 items-center gap-2">
                    <span
                      className={`size-3 shrink-0 rounded-full border ${s.status === "ACTIVE" ? "border-success bg-success shadow-[0_0_12px_2px_rgb(74_222_155/0.6)]" : s.status === "FINISHED" ? "border-rift-400 bg-rift-500" : "border-line-strong bg-void-800"}`}
                    />
                    <span className={`h-px flex-1 ${s.status === "UPCOMING" ? "bg-line" : "bg-rift-500/60"}`} />
                  </div>
                ))}
              </div>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {seasons.map((s, i) => (
                  <Reveal key={s.id} delay={(i % 3) * 0.08}>
                    <SeasonCard season={s} />
                  </Reveal>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
