"use client";

import { useEffect, useState } from "react";
import type { ServerStatus } from "@/types/server";

/** Клиентский опрос статуса раз в 60 секунд. */
export function useServerStatus() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/server-status", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as ServerStatus;
        if (alive) { setStatus(data); setFailed(false); }
      } catch {
        if (alive) setFailed(true);
      }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return { status, failed, loading: !status && !failed };
}

export function statusLabel(s: ServerStatus | null, failed: boolean) {
  if (failed || !s) return failed ? "Данные недоступны" : "Проверка…";
  if (s.state === "online") return "Онлайн";
  if (s.state === "offline") return "Офлайн";
  return s.reason === "disabled" ? "Мониторинг отключён" : "Данные недоступны";
}
