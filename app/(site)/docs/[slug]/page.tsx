import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Markdown } from "@/components/ui/markdown";
import { DOC_CATEGORY_LABELS } from "@/lib/labels";
import { cn, formatDate } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = await db.docPage.findFirst({ where: { slug, published: true } });
  if (!d) return { title: "Документ не найден" };
  return pageMetadata({ title: d.title, description: d.summary, path: `/docs/${d.slug}` });
}

export default async function DocPage({ params }: Props) {
  const { slug } = await params;
  const [doc, all] = await Promise.all([
    db.docPage.findFirst({ where: { slug, published: true } }),
    db.docPage.findMany({ where: { published: true }, orderBy: [{ category: "asc" }, { sortOrder: "asc" }], select: { slug: true, title: true, category: true } }),
  ]);
  if (!doc) notFound();
  const groups = ["RULES", "GUIDES", "HELP", "LEGAL"].map((c) => [c, all.filter((d) => d.category === c)] as const).filter(([, l]) => l.length);

  return (
    <div className="container-void grid gap-12 pt-28 pb-16 sm:pt-36 lg:grid-cols-[240px_1fr]">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <Link href="/docs" className="text-sm font-semibold text-ink-muted hover:text-ink">
          ← Вся документация
        </Link>
        <nav className="mt-6 space-y-6" aria-label="Документы">
          {groups.map(([cat, list]) => (
            <div key={cat}>
              <p className="eyebrow mb-3 !text-[0.6rem] !text-ink-faint">{DOC_CATEGORY_LABELS[cat]}</p>
              <ul className="space-y-1 border-l border-line">
                {list.map((d) => (
                  <li key={d.slug}>
                    <Link
                      href={`/docs/${d.slug}`}
                      aria-current={d.slug === doc.slug ? "page" : undefined}
                      className={cn("-ml-px block border-l py-1.5 pl-4 text-sm transition", d.slug === doc.slug ? "border-rift-400 text-rift-300" : "border-transparent text-ink-muted hover:text-ink")}
                    >
                      {d.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <article className="min-w-0 max-w-3xl">
        <p className="eyebrow">{DOC_CATEGORY_LABELS[doc.category]}</p>
        <h1 className="mt-4 font-display text-3xl font-bold text-ink sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 text-lg text-ink-muted">{doc.summary}</p>
        <p className="mt-3 text-xs text-ink-faint">Обновлено {formatDate(doc.updatedAt)}</p>
        <div className="hairline my-10" />
        <Markdown>{doc.content}</Markdown>
      </article>
    </div>
  );
}
