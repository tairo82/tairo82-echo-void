import "server-only";
import net from "node:net";
import { promises as dns } from "node:dns";
import { decodeVarInt, handshakePacket, parseStatusJson, statusRequestPacket, type ParsedStatus } from "./protocol";

/** Разрешает SRV-запись _minecraft._tcp, если порт стандартный. */
async function resolveTarget(host: string, port: number) {
  if (port === 25565 && !net.isIP(host)) {
    try {
      const srv = await dns.resolveSrv(`_minecraft._tcp.${host}`);
      if (srv[0]) return { host: srv[0].name, port: srv[0].port };
    } catch {
      /* SRV нет — используем исходный адрес */
    }
  }
  return { host, port };
}

/** Реальный Server List Ping по TCP. Бросает ошибку, если сервер недоступен. */
export async function pingMinecraftServer(host: string, port: number, timeoutMs = 4000): Promise<ParsedStatus & { latencyMs: number }> {
  const target = await resolveTarget(host, port);
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: target.host, port: target.port });
    let buffer = Buffer.alloc(0);
    const started = Date.now();
    let done = false;
    const finish = (err: Error | null, value?: ParsedStatus) => {
      if (done) return;
      done = true;
      socket.destroy();
      if (err) reject(err);
      else resolve({ ...value!, latencyMs: Date.now() - started });
    };
    socket.setTimeout(timeoutMs, () => finish(new Error("timeout")));
    socket.on("error", (e) => finish(e));
    socket.on("connect", () => {
      socket.write(handshakePacket(host, port));
      socket.write(statusRequestPacket());
    });
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length > 512 * 1024) return finish(new Error("ответ слишком большой"));
      try {
        const len = decodeVarInt(buffer, 0);
        if (!len || buffer.length < len.size + len.value) return;
        let offset = len.size;
        const id = decodeVarInt(buffer, offset);
        if (!id || id.value !== 0) return finish(new Error("неожиданный пакет"));
        offset += id.size;
        const strLen = decodeVarInt(buffer, offset);
        if (!strLen) return;
        offset += strLen.size;
        const json = buffer.subarray(offset, offset + strLen.value).toString("utf8");
        finish(null, parseStatusJson(json));
      } catch (e) {
        finish(e as Error);
      }
    });
  });
}
