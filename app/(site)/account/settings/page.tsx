import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { logoutEverywhereAction } from "@/features/auth/actions";
import { AvatarForm, PasswordForm, ProfileForm, RevokeSessionButton } from "@/features/account/client-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

function describeAgent(ua: string | null) {
  if (!ua) return "Неизвестное устройство";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Браузер";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return `${browser}${os ? ` · ${os}` : ""}`;
}

export default async function SettingsPage() {
  const user = await requireUser("/account/settings");
  const [u, sessions] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: user.id } }),
    db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" } }),
  ]);
  const card = "panel p-6 sm:p-8";
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className={card}>
        <h2 className="mb-6 font-display text-lg text-ink">Профиль</h2>
        <ProfileForm displayName={u.displayName} bio={u.bio} profilePublic={u.profilePublic} allowMessages={u.allowMessages} />
      </section>
      <div className="space-y-8">
        <section className={card}>
          <h2 className="mb-6 font-display text-lg text-ink">Аватар</h2>
          <div className="flex items-center gap-5">
            <Avatar src={u.avatarUrl} name={u.displayName} size={72} />
            <AvatarForm hasAvatar={!!u.avatarUrl} />
          </div>
          <p className="mt-4 text-xs text-ink-faint">JPEG, PNG, WebP, GIF или AVIF до 8 МБ. Изображение будет обрезано до квадрата 256×256.</p>
        </section>
        <section className={card}>
          <h2 className="mb-4 font-display text-lg text-ink">Аккаунт</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Email</dt><dd className="text-ink">{u.email} {u.emailVerifiedAt ? <Badge tone="success">подтверждён</Badge> : <Badge tone="warning">не подтверждён</Badge>}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Адрес профиля</dt><dd className="text-ink">/players/{u.handle}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Роль</dt><dd className="text-ink">{user.role.name}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Регистрация</dt><dd className="text-ink">{formatDate(u.createdAt)}</dd></div>
          </dl>
        </section>
      </div>
      <section className={card}>
        <h2 className="mb-6 font-display text-lg text-ink">Смена пароля</h2>
        <PasswordForm />
      </section>
      <section className={card}>
        <h2 className="mb-6 font-display text-lg text-ink">Активные сессии</h2>
        <ul className="divide-y divide-line">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div>
                <p className="text-ink">
                  {describeAgent(s.userAgent)} {s.id === user.sessionId && <Badge tone="success">текущая</Badge>}
                </p>
                <p className="text-xs text-ink-faint">
                  Активность: {formatDateTime(s.lastSeenAt)} · IP {s.ipAddress ?? "—"}
                </p>
              </div>
              {s.id !== user.sessionId && <RevokeSessionButton id={s.id} />}
            </li>
          ))}
        </ul>
        <form action={logoutEverywhereAction} className="mt-6">
          <Button variant="danger" size="sm" type="submit">
            Выйти на всех устройствах
          </Button>
        </form>
      </section>
    </div>
  );
}
