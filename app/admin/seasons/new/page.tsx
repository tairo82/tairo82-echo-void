import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { SeasonForm } from "@/features/admin/seasons/forms";
import { saveSeasonAction } from "@/features/admin/seasons/actions";

export const metadata = { title: "Новый сезон" };

export default async function NewSeasonPage() {
  await requirePermission("seasons.manage");
  const max = await db.season.aggregate({ _max: { number: true } });
  return (
    <>
      <AdminHeader title="Новый сезон" back={{ href: "/admin/seasons", label: "Сезоны" }} />
      <SeasonForm action={saveSeasonAction.bind(null, null)} nextNumber={(max._max.number ?? 0) + 1} />
    </>
  );
}
