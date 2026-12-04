import type { Metadata } from "next";
import Link from "next/link";
import { listPublicPlayers } from "@/features/players/queries";
import { PageHeader } from "@/components/ui/section-heading";
import { SearchForm } from "@/components/ui/search-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({ title: "Игроки", description: "Публичные профили игроков «Эхо Пустоты»: достижения, статистика и сюжетный прогресс.", path: "/players" });

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const { items, total, pages } = await listPublicPlayers(sp.q, page);
  return (
    <>
      <PageHeader eyebrow="Сообщество" title="Путники" description="Те, кто откликнулся на зов Пустоты.">
        <SearchForm action="/players" defaultValue={sp.q} placeholder="Ник, имя или Minecraft-ник…" />
      </PageHeader>
      <section className="py-14 sm:py-20">
        <div className="container-void">
          <p className="mb-6 text-sm text-ink-muted">Найдено: {total}</p>
          {items.length === 0 ? (
            <EmptyState title="Никого не найдено" />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((u) => (
                <li key={u.handle}>
                  <Link href={`/players/${u.handle}`} className="panel panel-interactive flex items-center gap-4 p-5">
                    <Avatar src={u.avatarUrl} name={u.displayName} size={52} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-ink">{u.displayName}</p>
                        {u.role.key !== "user" && <Badge tone="rift">{u.role.name}</Badge>}
                      </div>
                      <p className="truncate text-xs text-ink-muted">{u.minecraftProfile ? `MC: ${u.minecraftProfile.nickname}` : `@${u.handle}`}</p>
                      <p className="mt-1 text-xs text-ink-faint">
                        С {formatDate(u.createdAt)} · достижений: {u._count.achievements}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pagination page={page} pages={pages} buildHref={(p) => `/players?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`} />
        </div>
      </section>
    </>
  );
}
