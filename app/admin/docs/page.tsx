import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, NewButton, PublishedPill, Table, Td } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { deleteDocAction } from "@/features/admin/docs/actions";
import { DOC_CATEGORY_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Документы" };

export default async function AdminDocsPage() {
  await requirePermission("docs.manage");
  const docs = await db.docPage.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] });
  return (
    <>
      <AdminHeader title="Документы" description="Правила, руководства, FAQ и правовые документы." action={<NewButton href="/admin/docs/new">Новый документ</NewButton>} />
      <Table head={["Название", "Адрес", "Категория", "Статус", "Обновлено", ""]}>
        {docs.map((d) => (
          <tr key={d.id}>
            <Td><Link href={`/admin/docs/${d.id}`} className="font-semibold text-ink hover:text-rift-300">{d.title}</Link></Td>
            <Td><code className="text-xs">/docs/{d.slug}</code></Td>
            <Td>{DOC_CATEGORY_LABELS[d.category]}</Td>
            <Td><PublishedPill published={d.published} /></Td>
            <Td>{formatDate(d.updatedAt)}</Td>
            <Td className="text-right"><ConfirmActionButton action={deleteDocAction.bind(null, d.id)} label="Удалить" confirmText={`Удалить «${d.title}»?`} variant="ghost" /></Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
