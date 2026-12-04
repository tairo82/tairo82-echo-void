import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getLoreArticle } from "@/features/lore/queries";
import { db } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "@/components/ui/markdown";
import { ButtonLink } from "@/components/ui/button";
import { RarityLabel } from "@/components/content/achievement-badge";
import { LORE_CATEGORY_LABELS, LORE_CATEGORY_SLUGS } from "@/lib/labels";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const SLUG_BY_CATEGORY = Object.fromEntries(Object.entries(LORE_CATEGORY_SLUGS).map(([s, c]) => [c, s]));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const res = await getLoreArticle(null, slug);
  if (!res) return { title: "Запись не найдена" };
  if (res.article.unlockFlagId) return pageMetadata({ title: "Засекреченная запись", path: `/lore/${slug}`, noindex: true });
  return pageMetadata({ title: res.article.title, description: res.article.summary, path: `/lore/${slug}`, type: "article", image: res.article.coverUrl });
}

export default async function LoreArticlePage({ params }: Props) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const res = await getLoreArticle(user, slug);
  if (!res) notFound();
  const { article: a, locked } = res;
  const catSlug = SLUG_BY_CATEGORY[a.category];

  if (locked) {
    return (
      <div className="container-void flex min-h-[80vh] max-w-xl flex-col items-center justify-center pt-28 pb-16 text-center">
        <span className="grid size-20 place-items-center rounded-3xl border border-rift-400/40 bg-rift-500/10 text-rift-300 shadow-glow">
          <Lock className="size-8" />
        </span>
        <p className="eyebrow mt-8">Засекреченный материал</p>
        <h1 className="mt-4 font-display text-3xl text-ink">Эта запись пока скрыта</h1>
        <p className="mt-4 text-ink-muted">
          Материал открывается после события «<span className="text-ember">{a.unlockFlag?.title}</span>». Участвуйте в сюжете на сервере — прогресс синхронизируется с вашим профилем.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {user ? <ButtonLink href="/account/minecraft">Привязать Minecraft</ButtonLink> : <ButtonLink href={`/login?next=/lore/${a.slug}`}>Войти</ButtonLink>}
          <ButtonLink href="/lore/category/secret" variant="secondary">
            К секретным материалам
          </ButtonLink>
        </div>
      </div>
    );
  }

  const related = await db.loreArticle.findMany({
    where: { category: a.category, published: true, id: { not: a.id }, unlockFlagId: null },
    orderBy: { sortOrder: "asc" },
    take: 4,
    select: { slug: true, title: true, summary: true },
  });

  const facts: [string, string | null | undefined][] = a.character
    ? [["Прозвище", a.character.epithet], ["Принадлежность", a.character.affiliation], ["Статус", a.character.status], ["Первое появление", a.character.firstSeen]]
    : a.artifact
      ? [["Происхождение", a.artifact.origin], ["Сила", a.artifact.power], ["Где искать", a.artifact.location]]
      : [];

  const jsonLd = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.summary, dateModified: a.updatedAt.toISOString(), inLanguage: "ru-RU" };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="relative isolate overflow-hidden pt-28 pb-12 sm:pt-36 sm:pb-16">
        <div className="absolute inset-0 -z-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.coverUrl || "/images/lore/history.svg"} alt="" className="h-full w-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-void-950 via-void-950/80 to-void-950/50" />
        </div>
        <div className="container-void max-w-4xl">
          <nav aria-label="Хлебные крошки" className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <Link href="/lore" className="hover:text-ink">Лор</Link>
            <span>/</span>
            <Link href={`/lore/category/${catSlug}`} className="hover:text-ink">{LORE_CATEGORY_LABELS[a.category]}</Link>
          </nav>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge tone={a.unlockFlagId ? "ember" : "rift"}>{LORE_CATEGORY_LABELS[a.category]}</Badge>
            {a.eraLabel && <Badge>{a.eraLabel}</Badge>}
            {a.unlockFlagId && <Badge tone="success">Открыто вами</Badge>}
          </div>
          <h1 className="text-glow mt-5 font-display text-3xl font-bold sm:text-5xl">{a.title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-muted">{a.summary}</p>
        </div>
      </header>

      <div className="container-void grid max-w-6xl gap-12 pb-16 lg:grid-cols-[1fr_300px]">
        <Markdown>{a.content}</Markdown>
        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          {facts.length > 0 && (
            <div className="panel p-6">
              <p className="mb-4 font-display text-sm text-ink">{a.character ? "Досье" : "Свойства"}</p>
              {a.artifact && (
                <div className="mb-4">
                  <RarityLabel rarity={a.artifact.rarity} />
                </div>
              )}
              <dl className="space-y-3 text-sm">
                {facts.filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-ink-faint">{k}</dt>
                    <dd className="text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {related.length > 0 && (
            <div className="panel p-6">
              <p className="mb-4 font-display text-sm text-ink">Читайте также</p>
              <ul className="space-y-4">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link href={`/lore/${r.slug}`} className="group block">
                      <span className="font-semibold text-ink group-hover:text-rift-300">{r.title}</span>
                      <span className="mt-1 line-clamp-2 block text-xs text-ink-muted">{r.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link href={`/lore/category/${catSlug}`} className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" /> {LORE_CATEGORY_LABELS[a.category]}
          </Link>
        </aside>
      </div>
    </article>
  );
}
