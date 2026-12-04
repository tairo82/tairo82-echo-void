import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, AdminSection, Table, Td } from "@/components/admin/ui";
import { ConfirmActionButton } from "@/components/admin/admin-form";
import { AchievementIcon, RarityLabel } from "@/components/content/achievement-badge";
import { AchievementForm } from "@/features/admin/achievements/form";
import { deleteAchievementAction, saveAchievementAction } from "@/features/admin/achievements/actions";
import { ACHIEVEMENT_CATEGORY_LABELS } from "@/lib/labels";

export const metadata = { title: "Достижения" };

export default async function AdminAchievementsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermission("achievements.manage");
  const { edit } = await searchParams;
  const [items, seasons] = await Promise.all([
    db.achievement.findMany({ orderBy: [{ rarity: "desc" }, { title: "asc" }], include: { _count: { select: { users: true } } } }),
    db.season.findMany({ orderBy: { number: "asc" }, select: { id: true, number: true, title: true } }),
  ]);
  const editing = edit ? items.find((i) => i.id === edit) : undefined;
  return (
    <div className="space-y-8">
      <AdminHeader title="Достижения" description="Ключ достижения должен совпадать с ключом, который отправляет плагин сервера." />
      <AdminSection title={editing ? `Редактирование: ${editing.title}` : "Новое достижение"} action={editing && <Link href="/admin/achievements" className="text-xs text-rift-300">Отменить</Link>}>
        <AchievementForm key={editing?.id ?? "new"} action={saveAchievementAction.bind(null, editing?.id ?? null)} a={editing} seasons={seasons} />
      </AdminSection>
      <Table head={["", "Название", "Ключ", "Редкость", "Категория", "Выдано", ""]}>
        {items.map((a) => (
          <tr key={a.id}>
            <Td><AchievementIcon icon={a.icon} className="size-5 text-rift-300" /></Td>
            <Td className="text-ink">{a.title}{a.hidden && <span className="ml-2 text-xs text-ink-faint">(скрытое)</span>}</Td>
            <Td><code className="text-xs text-frost-300">{a.key}</code></Td>
            <Td><RarityLabel rarity={a.rarity} /></Td>
            <Td>{ACHIEVEMENT_CATEGORY_LABELS[a.category]}</Td>
            <Td>{a._count.users}</Td>
            <Td className="text-right whitespace-nowrap">
              <Link href={`/admin/achievements?edit=${a.id}`} className="mr-2 text-xs text-rift-300">Изменить</Link>
              <ConfirmActionButton action={deleteAchievementAction.bind(null, a.id)} label="Удалить" confirmText={`Удалить «${a.title}»? Оно пропадёт у всех игроков.`} variant="ghost" />
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
