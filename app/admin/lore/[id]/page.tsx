import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { LoreForm } from "@/features/admin/lore/forms";
import { saveLoreAction } from "@/features/admin/lore/actions";

export const metadata = { title: "Редактирование записи лора" };

export default async function EditLorePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("lore.manage");
  const { id } = await params;
  const [article, flags] = await Promise.all([
    db.loreArticle.findUnique({ where: { id }, include: { character: true, artifact: true } }),
    db.storyFlag.findMany({ orderBy: { key: "asc" } }),
  ]);
  if (!article) notFound();
  return (
    <>
      <AdminHeader title={article.title} description={<Link href={`/lore/${article.slug}`} target="_blank" className="text-rift-300 hover:underline">Открыть на сайте ↗</Link>} back={{ href: "/admin/lore", label: "Лор" }} />
      <LoreForm action={saveLoreAction.bind(null, article.id)} article={article} flags={flags} canSecret={can(user, "lore.secret")} />
    </>
  );
}
