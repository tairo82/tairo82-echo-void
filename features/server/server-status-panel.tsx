"use client";

import { Activity, Gauge, Users, Wifi } from "lucide-react";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";
import { statusLabel, useServerStatus } from "./use-server-status";

const REASONS: Record<string, string> = {
  disabled: "Мониторинг статуса отключён администрацией.",
  dns: "Адрес сервера не удаётся разрешить. Возможно, он ещё не настроен.",
  timeout: "Сервер не ответил вовремя. Возможно, идут технические работы.",
  unreachable: "Сервер не принимает подключения. Возможно, идут технические работы.",
};

/** Подробная панель статуса для страницы «Сервер». */
export function ServerStatusPanel({ configuredVersion }: { configuredVersion: string }) {
  const { status, failed, loading } = useServerStatus();
  const online = status?.state === "online";
  const tone = loading ? "text-ink-muted" : online ? "text-success" : status?.state === "offline" ? "text-danger" : "text-warning";

  const items = [
    { icon: Activity, label: "Статус", value: <span className={tone}>{statusLabel(status, failed)}</span> },
    { icon: Users, label: "Игроков онлайн", value: online ? `${formatNumber(status.playersOnline)} / ${formatNumber(status.playersMax)}` : "Данные недоступны" },
    { icon: Gauge, label: "Версия", value: online && status.versionName ? status.versionName : configuredVersion },
    { icon: Wifi, label: "Отклик", value: online ? `${status.latencyMs} мс` : "—" },
  ];

  return (
    <div className="panel p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-4 rounded-xl border border-line bg-void-900/50 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-rift-500/10 text-rift-300">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-ink-faint">{label}</p>
              <p className={cn("truncate font-semibold text-ink", loading && "animate-pulse")}>{loading ? "…" : value}</p>
            </div>
          </div>
        ))}
      </div>
      {online && status.motd && <p className="mt-5 rounded-xl border border-line bg-void-900/40 px-4 py-3 font-mono text-sm text-ink-muted">{status.motd}</p>}
      {!loading && !online && (
        <p className="mt-5 text-sm text-ink-muted">{failed ? "Не удалось получить данные о сервере." : status && "reason" in status ? REASONS[status.reason] : null}</p>
      )}
      {status && <p className="mt-4 text-xs text-ink-faint">Проверено: {formatDateTime(status.checkedAt)} · обновляется автоматически</p>}
    </div>
  );
}
