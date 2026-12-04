import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, AdminSection } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { SeasonEventForm, SeasonForm, SeasonImageForm } from "@/features/admin/seasons/forms";
import { addSeasonEventAction, addSeasonImageAction, deleteSeasonAction, deleteSeasonEventAction, deleteSeasonImageAction, saveSeasonAction } from "@/features/admin/seasons/actions";
import { SEASON_EVENT_KIND_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Редактирование сезона" };

export default async function EditSeasonPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("seasons.manage");
  const { id } = await params;
  const season = await db.season.findUnique({ where: { id }, include: { events: { orderBy: { date: "asc" } }, gallery: { orderBy: { sortOrder: "asc" } } } });
  if (!season) notFound();
  return (
    <div className="space-y-8">
      <AdminHeader
        title={`Сезон ${season.number}: ${season.title}`}
        description={<Link href={`/seasons/${season.slug}`} target="_blank" className="text-rift-300 hover:underline">Открыть на сайте ↗</Link>}
        back={{ href: "/admin/seasons", label: "Сезоны" }}
        action={<ConfirmActionButton action={deleteSeasonAction.bind(null, season.id)} label="Удалить сезон" confirmText="Удалить сезон вместе с хронологией и галереей?" redirectTo="/admin/seasons" />}
      />
      <SeasonForm action={saveSeasonAction.bind(null, season.id)} season={season} />

      <AdminSection title={`Хронология (${season.events.length})`}>
        <ul className="mb-6 divide-y divide-line">
          {season.events.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div>
                <p className="text-xs text-ink-faint">{formatDate(e.date)} · {SEASON_EVENT_KIND_LABELS[e.kind]}</p>
                <p className="font-semibold text-ink">{e.title}</p>
                <p className="text-ink-muted">{e.description}</p>
              </div>
              <ConfirmActionButton action={deleteSeasonEventAction.bind(null, e.id)} label="Удалить" confirmText="Удалить событие?" variant="ghost" />
            </li>
          ))}
        </ul>
        <SeasonEventForm action={addSeasonEventAction.bind(null, season.id)} />
      </AdminSection>

      <AdminSection title={`Галерея (${season.gallery.length})`}>
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {season.gallery.map((g) => (
            <figure key={g.id} className="overflow-hidden rounded-xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.url} alt={g.caption ?? ""} className="aspect-[4/3] w-full object-cover" />
              <figcaption className="flex items-center justify-between gap-2 p-2 text-xs text-ink-muted">
                <span className="truncate">{g.caption ?? "—"}</span>
                <ConfirmActionButton action={deleteSeasonImageAction.bind(null, g.id)} label="×" confirmText="Удалить изображение?" variant="ghost" />
              </figcaption>
            </figure>
          ))}
        </div>
        <SeasonImageForm action={addSeasonImageAction.bind(null, season.id)} />
      </AdminSection>
    </div>
  );
}
