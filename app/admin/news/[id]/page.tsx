import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader, PublishedPill } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { FormAlert } from "@/components/ui/form";
import { NewsForm } from "@/features/admin/news/news-form";
import { deleteNewsAction, saveNewsAction } from "@/features/admin/news/actions";

export const metadata = { title: "Редактирование новости" };

export default async function EditNewsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requirePermission("news.manage");
  const { id } = await params;
  const { created } = await searchParams;
  const [news, seasons] = await Promise.all([db.news.findUnique({ where: { id } }), db.season.findMany({ orderBy: { number: "asc" }, select: { id: true, title: true, number: true } })]);
  if (!news) notFound();
  return (
    <>
      <AdminHeader
        title={news.title}
        description={<span className="flex items-center gap-3"><PublishedPill published={news.published} />{news.published && <Link href={`/news/${news.slug}`} className="text-rift-300 hover:underline" target="_blank">Открыть на сайте ↗</Link>}</span>}
        back={{ href: "/admin/news", label: "Новости" }}
        action={can(user, "news.delete") ? <ConfirmActionButton action={deleteNewsAction.bind(null, news.id)} label="Удалить" confirmText="Удалить новость безвозвратно?" redirectTo="/admin/news" /> : undefined}
      />
      {created && <div className="mb-6"><FormAlert tone="success">Новость создана.</FormAlert></div>}
      <NewsForm action={saveNewsAction.bind(null, news.id)} news={news} seasons={seasons} canPublish={can(user, "news.publish")} />
    </>
  );
}
