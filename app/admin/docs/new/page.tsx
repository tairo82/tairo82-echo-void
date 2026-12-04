import { requirePermission } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { DocForm } from "@/features/admin/docs/forms";
import { saveDocAction } from "@/features/admin/docs/actions";

export const metadata = { title: "Новый документ" };

export default async function NewDocPage() {
  await requirePermission("docs.manage");
  return (
    <>
      <AdminHeader title="Новый документ" back={{ href: "/admin/docs", label: "Документы" }} />
      <DocForm action={saveDocAction.bind(null, null)} />
    </>
  );
}
