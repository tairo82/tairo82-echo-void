import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, Table, Td } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Журнал действий" };
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string; action?: string }> }) {
  await requirePermission("audit.view");
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const where = sp.action ? { action: { startsWith: sp.action.slice(0, 40) } } : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { displayName: true, id: true } }, targetUser: { select: { displayName: true, id: true } } } }),
    db.auditLog.count({ where }),
  ]);
  const prefixes = ["news", "season", "lore", "storyflag", "achievement", "user", "doc", "faq", "settings", "media"];
  return (
    <>
      <AdminHeader title="Журнал действий" description={`Все изменения, сделанные через панель администрации. Записей: ${total}.`} />
      <div className="mb-5 flex flex-wrap gap-2 text-xs">
        <Link href="/admin/audit" className={`rounded-full border px-3 py-1.5 ${!sp.action ? "border-rift-400 text-rift-300" : "border-line-strong text-ink-muted"}`}>Все</Link>
        {prefixes.map((p) => (
          <Link key={p} href={`/admin/audit?action=${p}`} className={`rounded-full border px-3 py-1.5 ${sp.action === p ? "border-rift-400 text-rift-300" : "border-line-strong text-ink-muted"}`}>{p}</Link>
        ))}
      </div>
      <Table head={["Время", "Кто", "Действие", "Объект", "Пользователь", "Детали", "IP"]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
            <Td>{r.actor ? <Link href={`/admin/users/${r.actor.id}`} className="text-ink hover:text-rift-300">{r.actor.displayName}</Link> : "—"}</Td>
            <Td><code className="text-xs text-frost-300">{r.action}</code></Td>
            <Td className="text-xs">{r.entityType}{r.entityId ? ` · ${r.entityId.slice(0, 12)}` : ""}</Td>
            <Td>{r.targetUser ? <Link href={`/admin/users/${r.targetUser.id}`} className="hover:text-ink">{r.targetUser.displayName}</Link> : "—"}</Td>
            <Td className="max-w-xs truncate text-xs">{r.details ? JSON.stringify(r.details) : ""}</Td>
            <Td className="text-xs">{r.ipAddress ?? ""}</Td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.max(1, Math.ceil(total / PAGE))} buildHref={(p) => `/admin/audit?${new URLSearchParams({ ...(sp.action ? { action: sp.action } : {}), page: String(p) })}`} />
    </>
  );
}
