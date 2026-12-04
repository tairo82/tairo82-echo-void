import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader, FilterLinks, NewButton, PublishedPill, Table, Td } from "@/components/admin/ui";
import { ActionButton, ConfirmActionButton } from "@/components/admin/admin-form";
import { SearchForm } from "@/components/ui/search-form";
import { deleteNewsAction, toggleNewsPublishedAction } from "@/features/admin/news/actions";
import { NEWS_CATEGORY_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Новости" };

export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await requirePermission("news.manage");
  const { q, status } = await searchParams;
  const news = await db.news.findMany({
    where: {
      ...(status === "published" ? { published: true } : status === "draft" ? { published: false } : {}),
      ...(q ? { title: { contains: q.slice(0, 100), mode: "insensitive" as const } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { author: { select: { displayName: true } } },
  });
  const canPublish = can(user, "news.publish");
  const canDelete = can(user, "news.delete");
  return (
    <>
      <AdminHeader title="Новости" description="Создание, редактирование и публикация новостей." action={<NewButton href="/admin/news/new">Новая новость</NewButton>} />
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <FilterLinks
          current={status ?? "all"}
          items={[
            { key: "all", label: "Все", href: "/admin/news" },
            { key: "published", label: "Опубликованные", href: "/admin/news?status=published" },
            { key: "draft", label: "Черновики", href: "/admin/news?status=draft" },
          ]}
        />
        <SearchForm action="/admin/news" defaultValue={q} placeholder="Поиск по заголовку" hidden={{ status }} />
      </div>
      <Table head={["Заголовок", "Категория", "Статус", "Дата", "Автор", ""]}>
        {news.map((n) => (
          <tr key={n.id}>
            <Td className="max-w-xs">
              <Link href={`/admin/news/${n.id}`} className="font-semibold text-ink hover:text-rift-300">{n.title}</Link>
            </Td>
            <Td>{NEWS_CATEGORY_LABELS[n.category]}</Td>
            <Td><PublishedPill published={n.published} /></Td>
            <Td>{formatDate(n.publishedAt ?? n.createdAt)}</Td>
            <Td>{n.author?.displayName ?? "—"}</Td>
            <Td className="text-right whitespace-nowrap">
              <div className="flex justify-end gap-1">
                {canPublish && <ActionButton action={toggleNewsPublishedAction.bind(null, n.id)} label={n.published ? "Скрыть" : "Опубликовать"} variant="ghost" />}
                {canDelete && <ConfirmActionButton action={deleteNewsAction.bind(null, n.id)} label="Удалить" confirmText={`Удалить новость «${n.title}»?`} variant="ghost" />}
              </div>
            </Td>
          </tr>
        ))}
      </Table>
      {news.length === 0 && <p className="mt-6 text-center text-sm text-ink-muted">Ничего не найдено.</p>}
    </>
  );
}
