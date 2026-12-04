import { Bell } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { getProfileData } from "@/features/players/queries";
import { ProfileAchievements, ProfileStats, ProfileStory } from "@/features/profile/profile-view";
import { MarkReadButton, ResendVerificationButton } from "@/features/account/client-forms";
import { FormAlert } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { ACTIVITY_LABELS } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string; mail?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/account");
  const [p, activity, notifications] = await Promise.all([
    getProfileData({ id: user.id }, true),
    db.userActivity.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 15 }),
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  if (!p) return null;
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-12">
      {sp.welcome && <FormAlert tone="success">Аккаунт создан. Добро пожаловать в «Эхо Пустоты»!</FormAlert>}
      {sp.mail === "failed" && <FormAlert>Не удалось отправить письмо для подтверждения. Попробуйте позже или обратитесь к администрации.</FormAlert>}
      {!user.emailVerified && (
        <div className="flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-warning">Подтвердите email ({user.email}) — это нужно для привязки Minecraft-аккаунта и восстановления доступа.</p>
          <ResendVerificationButton />
        </div>
      )}
      {!p.minecraftProfile && user.emailVerified && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rift-500/30 bg-rift-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-rift-300">Привяжите Minecraft-аккаунт, чтобы достижения и сюжетный прогресс синхронизировались с профилем.</p>
          <ButtonLink href="/account/minecraft" size="sm">Привязать</ButtonLink>
        </div>
      )}

      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-12">
          <ProfileAchievements p={p} showLocked />
          <ProfileStats p={p} />
          <ProfileStory p={p} />
        </div>
        <aside className="space-y-10">
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg text-ink">
                <Bell className="size-5 text-rift-300" /> Уведомления {unread > 0 && <span className="rounded-full bg-rift-500 px-2 text-xs text-white">{unread}</span>}
              </h2>
              {unread > 0 && <MarkReadButton />}
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-ink-muted">Уведомлений нет.</p>
            ) : (
              <ul className="space-y-2">
                {notifications.map((n) => (
                  <li key={n.id} className={`rounded-xl border p-4 text-sm ${n.readAt ? "border-line" : "border-rift-500/30 bg-rift-500/5"}`}>
                    <p className="font-semibold text-ink">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</p>
                    <p className="mt-0.5 text-ink-muted">{n.body}</p>
                    <p className="mt-1 text-xs text-ink-faint">{formatDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-4 font-display text-lg text-ink">История активности</h2>
            <ol className="relative space-y-4 border-l border-line pl-5">
              {activity.map((a) => (
                <li key={a.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[24px] size-2 rounded-full bg-rift-400" />
                  <p className="text-xs text-ink-faint">
                    {formatDateTime(a.createdAt)} · {ACTIVITY_LABELS[a.kind]}
                  </p>
                  <p className="text-ink">{a.message}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
