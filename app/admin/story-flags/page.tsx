import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, AdminSection, Table, Td } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { StoryFlagForm } from "@/features/admin/lore/forms";
import { deleteStoryFlagAction, saveStoryFlagAction } from "@/features/admin/lore/actions";

export const metadata = { title: "Сюжетные флаги" };

export default async function StoryFlagsPage() {
  await requirePermission("lore.secret");
  const flags = await db.storyFlag.findMany({ orderBy: { key: "asc" }, include: { _count: { select: { users: true, articles: true } } } });
  return (
    <div className="space-y-8">
      <AdminHeader title="Сюжетные флаги" description="Флаги выдаются игровым сервером (POST /api/integrations/minecraft/story) или вручную в карточке игрока и открывают секретные материалы лора." />
      <AdminSection title="Новый флаг"><StoryFlagForm action={saveStoryFlagAction} /></AdminSection>
      <Table head={["Ключ", "Название", "Материалов", "Игроков", ""]}>
        {flags.map((f) => (
          <tr key={f.id}>
            <Td><code className="text-frost-300">{f.key}</code></Td>
            <Td className="text-ink">{f.title}</Td>
            <Td>{f._count.articles}</Td>
            <Td>{f._count.users}</Td>
            <Td className="text-right"><ConfirmActionButton action={deleteStoryFlagAction.bind(null, f.id)} label="Удалить" confirmText="Удалить флаг? Связанные секретные материалы будут сняты с публикации." variant="ghost" /></Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
