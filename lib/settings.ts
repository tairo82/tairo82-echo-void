import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

/** Глобальные настройки проекта (строка id=1, создаётся при первом обращении). */
export const getSettings = cache(async () => {
  const existing = await db.serverSettings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return db.serverSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
});

export type Settings = Awaited<ReturnType<typeof getSettings>>;

export function serverAddressLabel(s: { serverAddress: string; serverPort: number }) {
  return s.serverPort === 25565 ? s.serverAddress : `${s.serverAddress}:${s.serverPort}`;
}
