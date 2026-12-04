export type ServerStatus = {
  address: string;
  port: number;
  configuredVersion: string;
  checkedAt: string;
} & (
  | {
      state: "online";
      playersOnline: number;
      playersMax: number;
      versionName: string | null;
      motd: string;
      latencyMs: number;
    }
  | { state: "offline" | "unavailable"; reason: "disabled" | "dns" | "timeout" | "unreachable" }
);
