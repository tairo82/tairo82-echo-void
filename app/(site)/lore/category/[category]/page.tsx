import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { listLore } from "@/features/lore/queries";
import { PageHeader } from "@/components/ui/section-heading";
import { LoreCard } from "@/components/content/lore-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Reveal } from "@/components/effects/reveal";
import { LORE_CATEGORY_DESCRIPTIONS, LORE_CATEGORY_LABELS, LORE_CATEGORY_SLUGS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";
import type { LoreCategory } from "@/lib/generated/prisma/client";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const cat = LORE_CATEGORY_SLUGS[category];
  if (!cat) return { title: "Раздел не найден" };
  return pageMetadata({ title: `${LORE_CATEGORY_LABELS[cat]} — Лор`, description: LORE_CATEGORY_DESCRIPTIONS[cat], path: `/lore/category/${category}` });
}

export default async function LoreCategoryPage({ params }: Props) {
  const { category } = await params;
  const cat = LORE_CATEGORY_SLUGS[category] as LoreCategory | undefined;
  if (!cat) notFound();
  const user = await getCurrentUser();
  const items = await listLore(user, { category: cat });

  return (
    <>
      <PageHeader eyebrow="Лор" title={LORE_CATEGORY_LABELS[cat]!} description={LORE_CATEGORY_DESCRIPTIONS[cat]} />
      <nav className="border-b border-line" aria-label="Разделы лора">
        <div className="container-void flex gap-1 overflow-x-auto py-3">
          <Link href="/lore" className="shrink-0 rounded-lg px-3 py-1.5 text-sm text-ink-muted hover:bg-white/5 hover:text-ink">
            Все разделы
          </Link>
          {Object.entries(LORE_CATEGORY_SLUGS).map(([slug, c]) => (
            <Link
              key={slug}
              href={`/lore/category/${slug}`}
              aria-current={slug === category ? "page" : undefined}
              className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm", slug === category ? "bg-rift-500/15 text-rift-300" : "text-ink-muted hover:bg-white/5 hover:text-ink")}
            >
              {LORE_CATEGORY_LABELS[c]}
            </Link>
          ))}
        </div>
      </nav>
      <section className="py-14 sm:py-20">
        <div className="container-void">
          {cat === "SECRET" && !user && (
            <p className="mb-8 rounded-xl border border-ember/30 bg-ember/5 px-5 py-4 text-sm text-ember">
              Секретные материалы открываются после участия в сюжетных событиях. <Link href="/login?next=/lore/category/secret" className="underline">Войдите</Link>, чтобы увидеть свой прогресс.
            </p>
          )}
          {items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((it, i) => (
                <Reveal key={it.id} delay={(i % 3) * 0.06}>
                  <LoreCard item={it} />
                </Reveal>
              ))}
            </div>
          ) : (
            <EmptyState title="Записей пока нет" description="Летописцы ещё работают над этим разделом." />
          )}
        </div>
      </section>
    </>
  );
}
