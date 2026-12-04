import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listPublishedNews, type NewsSort } from "@/features/news/queries";
import { NewsSortSelect } from "@/features/news/sort-select";
import { PageHeader } from "@/components/ui/section-heading";
import { SearchForm } from "@/components/ui/search-form";
import { NewsCard } from "@/components/content/news-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { NEWS_CATEGORY_LABELS, NEWS_CATEGORY_SLUGS } from "@/lib/labels";
import { cn, plural } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Новости и объявления",
  description: "Новости проекта, обновления, события, сюжет, конкурсы и объявления администрации «Эхо Пустоты».",
  path: "/news",
});

type SP = { q?: string; category?: string; sort?: string; page?: string };

export default async function NewsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const category = sp.category && NEWS_CATEGORY_SLUGS[sp.category] ? sp.category : undefined;
  const sort: NewsSort = sp.sort === "old" || sp.sort === "title" ? sp.sort : "new";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const { items, total, pages } = await listPublishedNews({ q: sp.q, category: category ? NEWS_CATEGORY_SLUGS[category] : undefined, sort, page });

  const href = (over: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged = { q: sp.q, category, sort: sort === "new" ? undefined : sort, page: undefined as string | undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/news?${s}` : "/news";
  };
  const featured = page === 1 && !sp.q && !category && sort === "new" ? items[0] : null;
  const rest = featured ? items.slice(1) : items;

  return (
    <>
      <PageHeader eyebrow="Вести из Пустоты" title="Новости" description="Обновления, события, сюжетные повороты и объявления администрации.">
        <SearchForm action="/news" defaultValue={sp.q} placeholder="Поиск новостей…" hidden={{ category, sort: sort === "new" ? undefined : sort }} />
      </PageHeader>

      <section className="py-12 sm:py-16">
        <div className="container-void">
          <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Категории">
              <Link href={href({ category: undefined })} className={cn("shrink-0 rounded-full border px-4 py-2 text-sm transition", !category ? "border-rift-400 bg-rift-500/15 text-rift-300" : "border-line-strong text-ink-muted hover:text-ink")}>
                Все
              </Link>
              {Object.entries(NEWS_CATEGORY_SLUGS).map(([slug, cat]) => (
                <Link
                  key={slug}
                  href={href({ category: slug })}
                  aria-current={category === slug ? "true" : undefined}
                  className={cn("shrink-0 rounded-full border px-4 py-2 text-sm transition", category === slug ? "border-rift-400 bg-rift-500/15 text-rift-300" : "border-line-strong text-ink-muted hover:text-ink")}
                >
                  {NEWS_CATEGORY_LABELS[cat]}
                </Link>
              ))}
            </nav>
            <Suspense>
              <NewsSortSelect value={sort} />
            </Suspense>
          </div>

          {(sp.q || category) && (
            <p className="mb-6 text-sm text-ink-muted">
              Найдено {total} {plural(total, ["публикация", "публикации", "публикаций"])}
              {sp.q && <> по запросу «<span className="text-ink">{sp.q}</span>»</>}
            </p>
          )}

          {items.length === 0 ? (
            <EmptyState title="Новостей не найдено" description="Попробуйте изменить запрос или категорию." />
          ) : (
            <>
              {featured && (
                <div className="mb-6">
                  <NewsCard news={featured} featured />
                </div>
              )}
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {rest.map((n) => (
                  <NewsCard key={n.id} news={n} />
                ))}
              </div>
            </>
          )}
          <Pagination page={page} pages={pages} buildHref={(p) => href({ page: p > 1 ? String(p) : undefined })} />
        </div>
      </section>
    </>
  );
}
