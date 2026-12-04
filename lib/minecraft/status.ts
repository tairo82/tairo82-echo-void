import "server-only";
import { getSettings } from "@/lib/settings";
import { pingMinecraftServer } from "./ping";
import type { ServerStatus } from "@/types/server";

const CACHE_MS = 30_000;
let cache: { key: string; at: number; value: ServerStatus } | null = null;
let inflight: Promise<ServerStatus> | null = null;

/** Статус сервера с кэшем 30 секунд. Никогда не возвращает выдуманные данные. */
export async function getServerStatus(): Promise<ServerStatus> {
  const settings = await getSettings();
  const key = `${settings.serverAddress}:${settings.serverPort}`;
  const base = {
    address: settings.serverAddress,
    port: settings.serverPort,
    configuredVersion: settings.minecraftVersion,
  };
  if (!settings.statusEnabled) {
    return { ...base, state: "unavailable", reason: "disabled", checkedAt: new Date().toISOString() };
  }
  if (cache && cache.key === key && Date.now() - cache.at < CACHE_MS) return cache.value;
  if (inflight) return inflight;

  inflight = (async () => {
    let value: ServerStatus;
    try {
      const r = await pingMinecraftServer(settings.serverAddress, settings.serverPort);
      value = {
        ...base,
        state: "online",
        playersOnline: r.playersOnline,
        playersMax: r.playersMax,
        versionName: r.versionName,
        motd: r.motd,
        latencyMs: r.latencyMs,
        checkedAt: new Date().toISOString(),
      };
    } catch (e) {
      const msg = String((e as Error)?.message || e);
      // ECONNREFUSED/timeout — сервер не отвечает; ENOTFOUND — адрес не разрешается.
      const reason = /ENOTFOUND|EAI_AGAIN/.test(msg) ? "dns" : /timeout/.test(msg) ? "timeout" : "unreachable";
      value = { ...base, state: reason === "dns" ? "unavailable" : "offline", reason, checkedAt: new Date().toISOString() };
    }
    cache = { key, at: Date.now(), value };
    return value;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

export function invalidateServerStatus() {
  cache = null;
}
