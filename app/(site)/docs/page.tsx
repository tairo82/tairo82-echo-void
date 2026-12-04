import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FileText, LifeBuoy, Scale } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui/section-heading";
import { SearchForm } from "@/components/ui/search-form";
import { EmptyState } from "@/components/ui/empty-state";
import { DOC_CATEGORY_LABELS } from "@/lib/labels";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Документация и правила",
  description: "Правила сервера и сообщества, руководство новичка, инструкция по подключению, FAQ и правовые документы.",
  path: "/docs",
});

const ICONS = { RULES: Scale, GUIDES: BookOpen, HELP: LifeBuoy, LEGAL: FileText } as const;
const ORDER = ["RULES", "GUIDES", "HELP", "LEGAL"] as const;

export default async function DocsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: raw } = await searchParams;
  const q = raw?.trim().slice(0, 100);
  const docs = await db.docPage.findMany({
    where: {
      published: true,
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { summary: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
    select: { slug: true, title: true, summary: true, category: true, updatedAt: true },
  });

  return (
    <>
      <PageHeader eyebrow="Документация" title="Правила и руководства" description="Всё, что нужно знать о правилах, игре и сайте.">
        <SearchForm action="/docs" defaultValue={q} placeholder="Поиск по документации…" />
      </PageHeader>
      <section className="py-14 sm:py-20">
        <div className="container-void space-y-14">
          {docs.length === 0 && <EmptyState title="Ничего не найдено" description="Попробуйте другой запрос." />}
          {ORDER.map((cat) => {
            const list = docs.filter((d) => d.category === cat);
            if (!list.length) return null;
            const Icon = ICONS[cat];
            return (
              <div key={cat}>
                <h2 className="mb-6 flex items-center gap-3 font-display text-xl text-ink">
                  <Icon className="size-5 text-rift-300" /> {DOC_CATEGORY_LABELS[cat]}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((d) => (
                    <Link key={d.slug} href={`/docs/${d.slug}`} className="panel panel-interactive block p-6">
                      <h3 className="font-display text-ink">{d.title}</h3>
                      <p className="mt-2 text-sm text-ink-muted">{d.summary}</p>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
