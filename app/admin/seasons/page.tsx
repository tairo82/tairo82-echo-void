import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, NewButton, PublishedPill, Table, Td } from "@/components/admin/ui";
import { SeasonStatusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Сезоны" };

export default async function AdminSeasonsPage() {
  await requirePermission("seasons.manage");
  const seasons = await db.season.findMany({ orderBy: { number: "asc" }, include: { _count: { select: { events: true, gallery: true } } } });
  return (
    <>
      <AdminHeader title="Сезоны" description="Сезоны, их статусы, хронология и галереи." action={<NewButton href="/admin/seasons/new">Новый сезон</NewButton>} />
      <Table head={["№", "Название", "Статус", "Даты", "Событий", "Видимость"]}>
        {seasons.map((s) => (
          <tr key={s.id}>
            <Td>{s.number}</Td>
            <Td><Link href={`/admin/seasons/${s.id}`} className="font-semibold text-ink hover:text-rift-300">{s.title}</Link></Td>
            <Td><SeasonStatusBadge status={s.status} /></Td>
            <Td>{s.startDate ? `${formatDate(s.startDate)} — ${s.endDate ? formatDate(s.endDate) : "…"}` : "не задано"}</Td>
            <Td>{s._count.events}</Td>
            <Td><PublishedPill published={s.published} /></Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
