import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { getServerStatus } from "@/lib/minecraft/status";
import { env } from "@/lib/env";
import { isMailConfigured } from "@/lib/mail";
import { AdminHeader, AdminSection } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Обзор" };

export default async function AdminDashboard() {
  const user = await requirePermission("admin.access");
  const [users, newUsers, news, drafts, lore, linked, status, audit] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gt: new Date(Date.now() - 7 * 86400_000) } } }),
    db.news.count({ where: { published: true } }),
    db.news.count({ where: { published: false } }),
    db.loreArticle.count(),
    db.minecraftProfile.count(),
    getServerStatus(),
    can(user, "audit.view") ? db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { displayName: true } } } }) : Promise.resolve([]),
  ]);
  const cards = [
    ["Пользователей", users, `+${newUsers} за 7 дней`],
    ["Привязано Minecraft", linked, ""],
    ["Новостей", news, `${drafts} в черновиках`],
    ["Записей лора", lore, ""],
  ] as const;
  const integrations = [
    ["Minecraft Server List Ping", status.state === "online" ? `онлайн · ${status.playersOnline}/${status.playersMax}` : status.state === "offline" ? "сервер не отвечает" : "данные недоступны", status.state === "online"],
    ["API интеграции с сервером", env.minecraftSecret ? "секрет задан" : "не настроено (MINECRAFT_INTEGRATION_SECRET)", !!env.minecraftSecret],
    ["Почта (SMTP)", isMailConfigured() ? "настроена" : env.isProduction ? "не настроена" : "dev: письма в консоль", isMailConfigured()],
    ["Discord webhook новостей", env.discordNewsWebhook ? "настроен" : "не настроен", !!env.discordNewsWebhook],
  ] as const;

  return (
    <>
      <AdminHeader title={`Здравствуйте, ${user.displayName}`} description={`Роль: ${user.role.name}`} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([label, value, sub]) => (
          <div key={label} className="panel p-5">
            <p className="text-xs text-ink-faint">{label}</p>
            <p className="mt-2 font-display text-3xl text-ink">{value}</p>
            {sub && <p className="mt-1 text-xs text-ink-muted">{sub}</p>}
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <AdminSection title="Состояние интеграций">
          <ul className="space-y-3 text-sm">
            {integrations.map(([name, value, ok]) => (
              <li key={name} className="flex items-center justify-between gap-4">
                <span className="text-ink">{name}</span>
                <span className={ok ? "text-success" : "text-ink-faint"}>{value}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-ink-faint">Инструкции по подключению — в documentation/INTEGRATIONS.md.</p>
        </AdminSection>
        {can(user, "audit.view") && (
          <AdminSection title="Последние действия" action={<Link href="/admin/audit" className="text-xs text-rift-300">Весь журнал</Link>}>
            {audit.length === 0 ? (
              <p className="text-sm text-ink-muted">Журнал пуст.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {audit.map((a) => (
                  <li key={a.id} className="flex justify-between gap-4">
                    <span className="text-ink">
                      {a.actor?.displayName ?? "Система"} · <code className="text-xs text-frost-300">{a.action}</code>
                    </span>
                    <span className="shrink-0 text-xs text-ink-faint">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        )}
      </div>
    </>
  );
}
