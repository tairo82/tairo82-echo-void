import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, can } from "@/lib/auth/session";
import { AdminHeader, AdminSection } from "@/components/admin/ui";
import { ActionButton, ConfirmActionButton } from "@/components/admin/admin-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { RarityLabel } from "@/components/content/achievement-badge";
import { BanForm, RoleForm, SelectGrantForm } from "@/features/admin/users/forms";
import {
  banUserAction, grantAchievementAction, grantStoryFlagAction, revokeAchievementAction, revokeStoryFlagAction,
  setUserRoleAction, toggleAchievementVisibilityAction, unbanUserAction,
} from "@/features/admin/users/actions";
import { ACTIVITY_LABELS } from "@/lib/labels";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Карточка игрока" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission("users.view");
  const { id } = await params;
  const u = await db.user.findUnique({
    where: { id },
    include: {
      role: true,
      minecraftProfile: { include: { statistics: true } },
      achievements: { include: { achievement: true }, orderBy: { grantedAt: "desc" } },
      storyProgress: { include: { flag: true } },
      activities: { orderBy: { createdAt: "desc" }, take: 20 },
      _count: { select: { sessions: true } },
    },
  });
  if (!u) notFound();
  const [roles, achievements, flags, auditRows] = await Promise.all([
    db.role.findMany({ orderBy: { priority: "desc" } }),
    db.achievement.findMany({ orderBy: { title: "asc" } }),
    db.storyFlag.findMany({ orderBy: { key: "asc" } }),
    db.auditLog.findMany({ where: { targetUserId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { actor: { select: { displayName: true } } } }),
  ]);
  const isSelf = actor.id === u.id;
  const outranks = actor.role.key === "owner" || u.role.priority < actor.role.priority;
  const manageable = !isSelf && outranks;
  const assignable = roles.filter((r) => actor.role.key === "owner" || r.priority < actor.role.priority);
  const earned = new Set(u.achievements.map((a) => a.achievementId));
  const hasFlags = new Set(u.storyProgress.map((s) => s.flagId));

  return (
    <div className="space-y-8">
      <AdminHeader title={u.displayName} back={{ href: "/admin/users", label: "Игроки" }} description={<Link href={`/players/${u.handle}`} target="_blank" className="text-rift-300 hover:underline">/players/{u.handle} ↗</Link>} />

      <AdminSection>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar src={u.avatarUrl} name={u.displayName} size={72} />
          <dl className="grid flex-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-ink-faint">Email</dt><dd className="text-ink">{u.email} {u.emailVerifiedAt ? <Badge tone="success">подтверждён</Badge> : <Badge tone="warning">не подтверждён</Badge>}</dd></div>
            <div><dt className="text-xs text-ink-faint">Роль</dt><dd className="text-ink">{u.role.name}</dd></div>
            <div><dt className="text-xs text-ink-faint">Регистрация</dt><dd className="text-ink">{formatDateTime(u.createdAt)}</dd></div>
            <div><dt className="text-xs text-ink-faint">Последний вход</dt><dd className="text-ink">{formatDateTime(u.lastLoginAt)}</dd></div>
            <div><dt className="text-xs text-ink-faint">Minecraft</dt><dd className="text-ink">{u.minecraftProfile ? `${u.minecraftProfile.nickname} · ${u.minecraftProfile.uuid}` : "не привязан"}</dd></div>
            <div><dt className="text-xs text-ink-faint">Активных сессий</dt><dd className="text-ink">{u._count.sessions}</dd></div>
          </dl>
        </div>
        {u.bannedAt && <p className="mt-5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">Заблокирован {formatDateTime(u.bannedAt)}{u.banReason ? `: ${u.banReason}` : ""}</p>}
      </AdminSection>

      {(can(actor, "users.roles") || can(actor, "users.ban")) && (
        <AdminSection title="Доступ">
          {!manageable ? (
            <p className="text-sm text-ink-muted">{isSelf ? "Это ваш аккаунт — изменение собственной роли и блокировка недоступны." : "Пользователь имеет равную или более высокую роль."}</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {can(actor, "users.roles") && <RoleForm action={setUserRoleAction.bind(null, u.id)} roles={assignable} current={u.role.key} />}
              {can(actor, "users.ban") && (u.bannedAt ? <div className="flex items-end"><ConfirmActionButton action={unbanUserAction.bind(null, u.id)} label="Снять блокировку" variant="secondary" size="md" confirmText="Снять блокировку?" /></div> : <BanForm action={banUserAction.bind(null, u.id)} />)}
            </div>
          )}
        </AdminSection>
      )}

      <AdminSection title={`Достижения (${u.achievements.length})`}>
        <ul className="mb-6 divide-y divide-line">
          {u.achievements.map((ua) => (
            <li key={ua.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <RarityLabel rarity={ua.achievement.rarity} />
                <p className="font-semibold text-ink">{ua.achievement.title} {!ua.visible && <Badge tone="warning">скрыто</Badge>}</p>
                <p className="text-xs text-ink-faint">{formatDate(ua.grantedAt)} · источник: {ua.source === "SERVER" ? "сервер" : ua.source === "ADMIN" ? "администрация" : "система"}</p>
              </div>
              {can(actor, "achievements.grant") && (
                <div className="flex gap-1">
                  <ActionButton action={toggleAchievementVisibilityAction.bind(null, ua.id)} label={ua.visible ? "Скрыть" : "Показать"} variant="ghost" />
                  <ConfirmActionButton action={revokeAchievementAction.bind(null, ua.id)} label="Отозвать" confirmText="Отозвать достижение? Действие будет записано в журнал." variant="ghost" />
                </div>
              )}
            </li>
          ))}
        </ul>
        {can(actor, "achievements.grant") && (
          <SelectGrantForm action={grantAchievementAction.bind(null, u.id)} name="achievementId" label="Выдать достижение" button="Выдать" options={achievements.filter((a) => !earned.has(a.id)).map((a) => ({ id: a.id, label: a.title }))} />
        )}
      </AdminSection>

      <AdminSection title={`Сюжетный прогресс (${u.storyProgress.length})`}>
        <ul className="mb-6 divide-y divide-line">
          {u.storyProgress.map((sp) => (
            <li key={sp.flagId} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-ink">{sp.flag.title} <code className="text-xs text-frost-300">{sp.flag.key}</code></span>
              {can(actor, "lore.secret") && <ConfirmActionButton action={revokeStoryFlagAction.bind(null, u.id, sp.flagId)} label="Отозвать" variant="ghost" />}
            </li>
          ))}
        </ul>
        {can(actor, "lore.secret") && <SelectGrantForm action={grantStoryFlagAction.bind(null, u.id)} name="flagId" label="Выдать сюжетный флаг" button="Выдать" options={flags.filter((f) => !hasFlags.has(f.id)).map((f) => ({ id: f.id, label: f.title }))} />}
      </AdminSection>

      <div className="grid gap-8 lg:grid-cols-2">
        <AdminSection title="Активность пользователя">
          <ul className="space-y-2 text-sm">
            {u.activities.map((a) => (
              <li key={a.id}><span className="text-xs text-ink-faint">{formatDateTime(a.createdAt)} · {ACTIVITY_LABELS[a.kind]}</span><br /><span className="text-ink">{a.message}</span></li>
            ))}
          </ul>
        </AdminSection>
        <AdminSection title="Действия администрации">
          {auditRows.length === 0 ? <p className="text-sm text-ink-muted">Нет записей.</p> : (
            <ul className="space-y-2 text-sm">
              {auditRows.map((a) => (
                <li key={a.id}><span className="text-xs text-ink-faint">{formatDateTime(a.createdAt)} · {a.actor?.displayName ?? "—"}</span><br /><code className="text-frost-300">{a.action}</code></li>
              ))}
            </ul>
          )}
        </AdminSection>
      </div>
    </div>
  );
}
