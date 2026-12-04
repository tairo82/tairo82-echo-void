import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { listLore, loreCategoryCounts } from "@/features/lore/queries";
import { PageHeader } from "@/components/ui/section-heading";
import { SearchForm } from "@/components/ui/search-form";
import { LoreCard } from "@/components/content/lore-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Reveal } from "@/components/effects/reveal";
import { LORE_CATEGORY_DESCRIPTIONS, LORE_CATEGORY_LABELS, LORE_CATEGORY_SLUGS } from "@/lib/labels";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Лор — энциклопедия мира",
  description: "История мира, древние цивилизации, персонажи, Разломы, артефакты, организации и загадки вселенной «Эхо Пустоты».",
  path: "/lore",
});

const SLUG_BY_CATEGORY = Object.fromEntries(Object.entries(LORE_CATEGORY_SLUGS).map(([s, c]) => [c, s]));

export default async function LorePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const user = await getCurrentUser();
  const [counts, results] = await Promise.all([loreCategoryCounts(), q ? listLore(user, { q }) : Promise.resolve(null)]);

  return (
    <>
      <PageHeader eyebrow="Энциклопедия" title="Лор Пустоты" description="Всё, что известно о мире, — и кое-что из того, что лучше было бы забыть. Некоторые записи открываются только участникам сюжетных событий.">
        <SearchForm action="/lore" defaultValue={q} placeholder="Поиск по энциклопедии…" />
      </PageHeader>

      <section className="py-16 sm:py-20">
        <div className="container-void">
          {results ? (
            <>
              <p className="mb-8 text-ink-muted">
                Результаты по запросу «<span className="text-ink">{q}</span>»: {results.length}
                <Link href="/lore" className="ml-4 text-sm text-rift-300 hover:underline">
                  Сбросить
                </Link>
              </p>
              {results.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map((it) => (
                    <LoreCard key={it.id} item={it} />
                  ))}
                </div>
              ) : (
                <EmptyState title="Ничего не найдено" description="Пустота хранит молчание. Попробуйте другой запрос." />
              )}
            </>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(LORE_CATEGORY_LABELS).map(([cat, label], i) => (
                <Reveal key={cat} delay={(i % 3) * 0.07}>
                  <Link href={`/lore/category/${SLUG_BY_CATEGORY[cat]}`} className="panel panel-interactive group relative block h-full overflow-hidden">
                    <div className="relative aspect-[16/9] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/images/lore/${SLUG_BY_CATEGORY[cat]}.svg`} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-100" />
                      <div className="absolute inset-0 bg-gradient-to-t from-void-850 via-void-850/40 to-transparent" />
                      <span className="absolute top-4 right-4 rounded-full border border-line-strong bg-void-950/70 px-2.5 py-0.5 text-xs text-ink-muted backdrop-blur">
                        {counts.get(cat as never) ?? 0}
                      </span>
                    </div>
                    <div className="p-6 pt-2">
                      <h2 className="font-display text-xl text-ink group-hover:text-rift-300">{label}</h2>
                      <p className="mt-2 text-sm text-ink-muted">{LORE_CATEGORY_DESCRIPTIONS[cat]}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
