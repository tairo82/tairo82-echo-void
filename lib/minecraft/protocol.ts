/** Низкоуровневые утилиты протокола Minecraft (Server List Ping). Чистые функции — покрыты тестами. */

export function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    bytes.push(b);
  } while (v !== 0);
  return Buffer.from(bytes);
}

/** Возвращает значение и количество прочитанных байт, либо null, если данных недостаточно. */
export function decodeVarInt(buf: Buffer, offset = 0): { value: number; size: number } | null {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (true) {
    if (pos >= buf.length) return null;
    const b = buf[pos++]!;
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7;
    if (shift > 35) throw new Error("VarInt слишком длинный");
  }
  return { value: result | 0, size: pos - offset };
}

export function encodeString(s: string): Buffer {
  const data = Buffer.from(s, "utf8");
  return Buffer.concat([encodeVarInt(data.length), data]);
}

export function packet(id: number, payload: Buffer): Buffer {
  const body = Buffer.concat([encodeVarInt(id), payload]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

export function handshakePacket(host: string, port: number, protocolVersion = -1): Buffer {
  const portBuf = Buffer.alloc(2);
  portBuf.writeUInt16BE(port);
  return packet(0x00, Buffer.concat([encodeVarInt(protocolVersion), encodeString(host), portBuf, encodeVarInt(1)]));
}

export const statusRequestPacket = () => packet(0x00, Buffer.alloc(0));

type ChatComponent = string | { text?: string; extra?: ChatComponent[]; translate?: string };

/** Превращает MOTD (строку или chat-компонент) в простой текст без §-кодов. */
export function motdToText(c: unknown): string {
  const walk = (n: ChatComponent | undefined): string => {
    if (n == null) return "";
    if (typeof n === "string") return n;
    return (n.text ?? n.translate ?? "") + (n.extra ?? []).map(walk).join("");
  };
  return walk(c as ChatComponent).replace(/§[0-9a-fk-or]/gi, "").trim();
}

export type ParsedStatus = {
  versionName: string | null;
  protocol: number | null;
  playersOnline: number;
  playersMax: number;
  motd: string;
  favicon: string | null;
};

export function parseStatusJson(json: string): ParsedStatus {
  const data = JSON.parse(json) as {
    version?: { name?: string; protocol?: number };
    players?: { online?: number; max?: number };
    description?: unknown;
    favicon?: string;
  };
  const favicon = typeof data.favicon === "string" && data.favicon.startsWith("data:image/png;base64,") ? data.favicon : null;
  return {
    versionName: data.version?.name ?? null,
    protocol: typeof data.version?.protocol === "number" ? data.version.protocol : null,
    playersOnline: Math.max(0, Number(data.players?.online ?? 0) | 0),
    playersMax: Math.max(0, Number(data.players?.max ?? 0) | 0),
    motd: motdToText(data.description),
    favicon,
  };
}
