import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { NewsForm } from "@/features/admin/news/news-form";
import { saveNewsAction } from "@/features/admin/news/actions";

export const metadata = { title: "Новая новость" };

export default async function NewNewsPage() {
  const user = await requirePermission("news.manage");
  const seasons = await db.season.findMany({ orderBy: { number: "asc" }, select: { id: true, title: true, number: true } });
  return (
    <>
      <AdminHeader title="Новая новость" back={{ href: "/admin/news", label: "Новости" }} />
      <NewsForm action={saveNewsAction.bind(null, null)} seasons={seasons} canPublish={can(user, "news.publish")} />
    </>
  );
}
