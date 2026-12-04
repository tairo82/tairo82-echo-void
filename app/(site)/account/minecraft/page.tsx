import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { LinkCodeForm, UnlinkButton } from "@/features/account/client-forms";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MinecraftPage() {
  const user = await requireUser("/account/minecraft");
  const [profile, pending] = await Promise.all([
    db.minecraftProfile.findUnique({ where: { userId: user.id } }),
    db.minecraftLinkRequest.findFirst({ where: { userId: user.id, status: "PENDING", expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <section className="panel p-6 sm:p-8">
        <h2 className="font-display text-lg text-ink">Minecraft-аккаунт</h2>
        {profile ? (
          <div className="mt-6 space-y-6">
            <div className="flex items-center gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://mc-heads.net/avatar/${profile.uuid}/64`} alt="" width={64} height={64} className="rounded-xl" />
              <div>
                <p className="font-display text-xl text-ink">{profile.nickname}</p>
                <p className="font-mono text-xs break-all text-ink-faint">{profile.uuid}</p>
              </div>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Привязан</dt><dd className="text-ink">{formatDate(profile.linkedAt)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Последний раз в игре</dt><dd className="text-ink">{profile.lastSeenAt ? formatDateTime(profile.lastSeenAt) : "—"}</dd></div>
            </dl>
            <UnlinkButton />
          </div>
        ) : (
          <div className="mt-6">
            {pending && <p className="mb-5 text-sm text-ink-muted">Есть активный запрос для ника <b className="text-ink">{pending.nickname}</b> (до {formatDateTime(pending.expiresAt)}). Создание нового запроса отменит предыдущий.</p>}
            <LinkCodeForm
              disabledReason={!user.emailVerified ? "Подтвердите email, чтобы привязать Minecraft-аккаунт." : !env.minecraftSecret ? "Интеграция с игровым сервером ещё не подключена. Привязка станет доступна после её настройки администрацией." : undefined}
            />
          </div>
        )}
      </section>
      <aside className="panel p-6 sm:p-8">
        <ShieldCheck className="size-7 text-success" />
        <h2 className="mt-4 font-display text-lg text-ink">Как работает привязка</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink-muted">
          <li>Вы указываете ник и получаете одноразовый код, действующий 15 минут.</li>
          <li>Вы заходите на сервер под этим ником и вводите <code className="text-frost-300">/link КОД</code>.</li>
          <li>Сервер сам сообщает сайту ваш UUID подписанным запросом — указать чужой UUID вручную невозможно.</li>
          <li>Один Minecraft-аккаунт может быть привязан только к одному профилю.</li>
        </ol>
      </aside>
    </div>
  );
}
