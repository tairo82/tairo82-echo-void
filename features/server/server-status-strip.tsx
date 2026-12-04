"use client";

import { cn, formatNumber } from "@/lib/utils";
import { statusLabel, useServerStatus } from "./use-server-status";

/** Полоса статуса для Hero: статус, версия, онлайн. */
export function ServerStatusStrip({ configuredVersion }: { configuredVersion: string }) {
  const { status, failed, loading } = useServerStatus();
  const online = status?.state === "online";
  const dot = loading ? "bg-ink-faint" : online ? "bg-success shadow-[0_0_12px_2px_rgb(74_222_155/0.7)]" : status?.state === "offline" ? "bg-danger" : "bg-warning";
  const version = online && status.versionName ? status.versionName : configuredVersion;

  return (
    <dl className="grid grid-cols-[1.5fr_1fr_1fr] divide-x divide-line overflow-hidden rounded-2xl border border-line-strong bg-void-900/60 backdrop-blur-md">
      <div className="px-3 py-3 sm:px-6 sm:py-4">
        <dt className="text-[10px] tracking-[0.2em] text-ink-faint uppercase sm:text-[11px]">Статус</dt>
        <dd className="mt-1 flex items-center gap-2 text-sm font-semibold text-ink sm:text-base">
          <span className={cn("size-2 shrink-0 rounded-full", dot, loading && "animate-pulse")} />
          <span className="truncate">{statusLabel(status, failed)}</span>
        </dd>
      </div>
      <div className="px-3 py-3 sm:px-6 sm:py-4">
        <dt className="text-[10px] tracking-[0.2em] text-ink-faint uppercase sm:text-[11px]">Версия</dt>
        <dd className="mt-1 truncate text-sm font-semibold text-ink sm:text-base">{version}</dd>
      </div>
      <div className="px-3 py-3 sm:px-6 sm:py-4">
        <dt className="text-[10px] tracking-[0.2em] text-ink-faint uppercase sm:text-[11px]">Онлайн</dt>
        <dd className="mt-1 text-sm font-semibold text-ink sm:text-base">
          {online ? (
            <>
              {formatNumber(status.playersOnline)}
              <span className="text-ink-faint"> / {formatNumber(status.playersMax)}</span>
            </>
          ) : (
            <span className="text-ink-muted">—</span>
          )}
        </dd>
      </div>
    </dl>
  );
}
