import Link from "next/link";
import { Lock } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader, FilterLinks, NewButton, PublishedPill, Table, Td } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { deleteLoreAction } from "@/features/admin/lore/actions";
import { LORE_CATEGORY_LABELS } from "@/lib/labels";
import type { LoreCategory } from "@/lib/generated/prisma/client";

export const metadata = { title: "Лор" };

export default async function AdminLorePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const user = await requirePermission("lore.manage");
  const { category } = await searchParams;
  const valid = category && category in LORE_CATEGORY_LABELS ? (category as LoreCategory) : undefined;
  const items = await db.loreArticle.findMany({ where: valid ? { category: valid } : {}, orderBy: [{ category: "asc" }, { sortOrder: "asc" }], include: { unlockFlag: { select: { title: true } } } });
  return (
    <>
      <AdminHeader title="Лор" description="Статьи энциклопедии, персонажи, артефакты и секретные материалы." action={<NewButton href="/admin/lore/new">Новая запись</NewButton>} />
      <FilterLinks current={valid ?? "all"} items={[{ key: "all", label: "Все", href: "/admin/lore" }, ...Object.entries(LORE_CATEGORY_LABELS).map(([k, v]) => ({ key: k, label: v, href: `/admin/lore?category=${k}` }))]} />
      <Table head={["Название", "Раздел", "Доступ", "Статус", ""]}>
        {items.map((a) => (
          <tr key={a.id}>
            <Td><Link href={`/admin/lore/${a.id}`} className="font-semibold text-ink hover:text-rift-300">{a.title}</Link></Td>
            <Td>{LORE_CATEGORY_LABELS[a.category]}</Td>
            <Td>{a.unlockFlag ? <span className="inline-flex items-center gap-1 text-ember"><Lock className="size-3" />{a.unlockFlag.title}</span> : "Публичный"}</Td>
            <Td><PublishedPill published={a.published} /></Td>
            <Td className="text-right">{(!a.unlockFlagId || can(user, "lore.secret")) && <ConfirmActionButton action={deleteLoreAction.bind(null, a.id)} label="Удалить" confirmText={`Удалить «${a.title}»?`} variant="ghost" />}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
