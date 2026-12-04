import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { DocForm } from "@/features/admin/docs/forms";
import { saveDocAction } from "@/features/admin/docs/actions";

export const metadata = { title: "Редактирование документа" };

export default async function EditDocPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("docs.manage");
  const { id } = await params;
  const doc = await db.docPage.findUnique({ where: { id } });
  if (!doc) notFound();
  return (
    <>
      <AdminHeader title={doc.title} back={{ href: "/admin/docs", label: "Документы" }} description={<Link href={`/docs/${doc.slug}`} target="_blank" className="text-rift-300 hover:underline">Открыть на сайте ↗</Link>} />
      <DocForm action={saveDocAction.bind(null, doc.id)} doc={doc} />
    </>
  );
}
