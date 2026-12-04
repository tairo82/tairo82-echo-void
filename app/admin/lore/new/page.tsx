import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { LoreForm } from "@/features/admin/lore/forms";
import { saveLoreAction } from "@/features/admin/lore/actions";

export const metadata = { title: "Новая запись лора" };

export default async function NewLorePage() {
  const user = await requirePermission("lore.manage");
  const flags = await db.storyFlag.findMany({ orderBy: { key: "asc" } });
  return (
    <>
      <AdminHeader title="Новая запись лора" back={{ href: "/admin/lore", label: "Лор" }} />
      <LoreForm action={saveLoreAction.bind(null, null)} flags={flags} canSecret={can(user, "lore.secret")} />
    </>
  );
}
