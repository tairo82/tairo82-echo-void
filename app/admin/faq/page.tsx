import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, AdminSection, PublishedPill } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { FaqForm } from "@/features/admin/docs/forms";
import { deleteFaqAction, saveFaqAction } from "@/features/admin/docs/actions";

export const metadata = { title: "FAQ" };

export default async function AdminFaqPage() {
  await requirePermission("docs.manage");
  const items = await db.faqItem.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="space-y-8">
      <AdminHeader title="FAQ" description="Вопросы на главной странице и странице сервера." />
      <AdminSection title="Новый вопрос"><FaqForm action={saveFaqAction.bind(null, null)} /></AdminSection>
      {items.map((f) => (
        <AdminSection key={f.id} title={f.question} action={<div className="flex items-center gap-2"><PublishedPill published={f.published} /><ConfirmActionButton action={deleteFaqAction.bind(null, f.id)} label="Удалить" confirmText="Удалить вопрос?" variant="ghost" /></div>}>
          <FaqForm action={saveFaqAction.bind(null, f.id)} item={f} />
        </AdminSection>
      ))}
    </div>
  );
}
