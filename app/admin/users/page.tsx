import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { AdminHeader, Table, Td, FilterLinks } from "@/components/admin/ui";
import { SearchForm } from "@/components/ui/search-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { Prisma } from "@/lib/generated/prisma/client";

export const metadata = { title: "Игроки" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  await requirePermission("users.view");
  const { q, filter } = await searchParams;
  const term = q?.trim().slice(0, 100);
  const where: Prisma.UserWhereInput = {
    ...(filter === "banned" ? { bannedAt: { not: null } } : filter === "staff" ? { role: { priority: { gt: 0 } } } : filter === "unverified" ? { emailVerifiedAt: null } : {}),
    ...(term ? { OR: [{ email: { contains: term, mode: "insensitive" } }, { handle: { contains: term.toLowerCase() } }, { displayName: { contains: term, mode: "insensitive" } }, { minecraftProfile: { nickname: { contains: term, mode: "insensitive" } } }] } : {}),
  };
  const users = await db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { role: true, minecraftProfile: { select: { nickname: true } } } });
  return (
    <>
      <AdminHeader title="Игроки" description="Профили, роли, достижения и блокировки." />
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <FilterLinks current={filter ?? "all"} items={[
          { key: "all", label: "Все", href: "/admin/users" },
          { key: "staff", label: "Команда", href: "/admin/users?filter=staff" },
          { key: "unverified", label: "Без подтверждения", href: "/admin/users?filter=unverified" },
          { key: "banned", label: "Заблокированные", href: "/admin/users?filter=banned" },
        ]} />
        <SearchForm action="/admin/users" defaultValue={q} placeholder="Email, ник, Minecraft…" hidden={{ filter }} />
      </div>
      <Table head={["Пользователь", "Email", "Minecraft", "Роль", "Регистрация", "Статус"]}>
        {users.map((u) => (
          <tr key={u.id}>
            <Td>
              <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-rift-300">
                <Avatar src={u.avatarUrl} name={u.displayName} size={32} /> {u.displayName}
              </Link>
            </Td>
            <Td>{u.email}</Td>
            <Td>{u.minecraftProfile?.nickname ?? "—"}</Td>
            <Td>{u.role.name}</Td>
            <Td>{formatDate(u.createdAt)}</Td>
            <Td>{u.bannedAt ? <Badge tone="danger">Заблокирован</Badge> : u.emailVerifiedAt ? <Badge tone="success">Активен</Badge> : <Badge tone="warning">Email не подтверждён</Badge>}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
