import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublishedNewsBySlug, getRelatedNews } from "@/features/news/queries";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Markdown } from "@/components/ui/markdown";
import { NewsCard, newsCover } from "@/components/content/news-card";
import { NEWS_CATEGORY_LABELS, NEWS_CATEGORY_SLUGS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import { pageMetadata, siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const SLUG_BY_CAT = Object.fromEntries(Object.entries(NEWS_CATEGORY_SLUGS).map(([s, c]) => [c, s]));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const n = await getPublishedNewsBySlug(slug);
  if (!n) return { title: "Новость не найдена" };
  return pageMetadata({ title: n.title, description: n.excerpt, path: `/news/${n.slug}`, type: "article", image: n.coverUrl });
}

export default async function NewsArticlePage({ params }: Props) {
  const { slug } = await params;
  const n = await getPublishedNewsBySlug(slug);
  if (!n) notFound();
  const related = await getRelatedNews(n.id, n.category);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: n.title,
    description: n.excerpt,
    datePublished: n.publishedAt?.toISOString(),
    dateModified: n.updatedAt.toISOString(),
    author: n.author ? { "@type": "Person", name: n.author.displayName } : undefined,
    mainEntityOfPage: `${siteUrl()}/news/${n.slug}`,
    inLanguage: "ru-RU",
  };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="pt-28 sm:pt-36">
        <div className="container-void max-w-3xl">
          <Link href="/news" className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" /> Все новости
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-ink-faint">
            <Link href={`/news?category=${SLUG_BY_CAT[n.category]}`}>
              <Badge tone="rift">{NEWS_CATEGORY_LABELS[n.category]}</Badge>
            </Link>
            <time dateTime={n.publishedAt?.toISOString()}>{formatDate(n.publishedAt)}</time>
            {n.season && (
              <Link href={`/seasons/${n.season.slug}`} className="hover:text-ink">
                · {n.season.title}
              </Link>
            )}
          </div>
          <h1 className="mt-5 font-display text-3xl leading-tight font-bold text-ink sm:text-5xl">{n.title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-muted">{n.excerpt}</p>
          {n.author && (
            <Link href={`/players/${n.author.handle}`} className="mt-8 inline-flex items-center gap-3 text-sm">
              <Avatar src={n.author.avatarUrl} name={n.author.displayName} size={36} />
              <span>
                <span className="block text-ink-faint">Автор</span>
                <span className="font-semibold text-ink">{n.author.displayName}</span>
              </span>
            </Link>
          )}
        </div>
        <div className="container-void mt-10 max-w-5xl">
          <div className="panel overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={newsCover(n)} alt="" className="aspect-[16/8] w-full object-cover" />
          </div>
        </div>
      </header>
      <div className="container-void max-w-3xl py-12 sm:py-16">
        <Markdown>{n.content}</Markdown>
      </div>
      {related.length > 0 && (
        <section className="border-t border-line py-16">
          <div className="container-void">
            <h2 className="mb-8 font-display text-2xl text-ink">Ещё по теме</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {related.map((r) => (
                <NewsCard key={r.id} news={r} />
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
