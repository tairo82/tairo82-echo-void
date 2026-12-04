import Link from "next/link";
import { Pin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { NEWS_CATEGORY_LABELS } from "@/lib/labels";
import { cn, formatDate } from "@/lib/utils";

type NewsCardData = {
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  category: string;
  publishedAt: Date | null;
  pinned?: boolean;
  author?: { displayName: string } | null;
};

export function newsCover(n: { coverUrl: string | null; category: string }) {
  return n.coverUrl || `/images/news/${n.category.toLowerCase()}.svg`;
}

export function NewsCard({ news, featured }: { news: NewsCardData; featured?: boolean }) {
  return (
    <article className={cn("panel panel-interactive group flex h-full flex-col overflow-hidden", featured && "md:flex-row")}>
      <Link href={`/news/${news.slug}`} className={cn("relative block overflow-hidden", featured ? "aspect-[16/9] md:aspect-auto md:w-3/5" : "aspect-[16/9]")} tabIndex={-1} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={newsCover(news)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-void-850 via-transparent to-transparent" />
      </Link>
      <div className={cn("flex flex-1 flex-col p-5 sm:p-6", featured && "md:justify-center md:p-10")}>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
          <Badge tone="rift">{NEWS_CATEGORY_LABELS[news.category]}</Badge>
          {news.pinned && (
            <Badge tone="ember">
              <Pin className="size-3" /> Закреплено
            </Badge>
          )}
          <time dateTime={news.publishedAt?.toISOString()}>{formatDate(news.publishedAt)}</time>
        </div>
        <h3 className={cn("font-display font-semibold text-ink transition-colors group-hover:text-rift-300", featured ? "text-2xl sm:text-3xl" : "text-lg")}>
          <Link href={`/news/${news.slug}`} className="after:absolute after:inset-0">
            {news.title}
          </Link>
        </h3>
        <p className={cn("mt-3 text-sm leading-relaxed text-ink-muted", !featured && "line-clamp-3")}>{news.excerpt}</p>
        {news.author && <p className="mt-auto pt-5 text-xs text-ink-faint">Автор: {news.author.displayName}</p>}
      </div>
    </article>
  );
}
