// Minecraft Server List Ping (the same protocol the game's multiplayer screen uses).
// Works with any vanilla/Paper/etc. server without a separate HTTP API.
import net from 'node:net';
import { promises as dns } from 'node:dns';
import type { ServerStatus } from '../../shared/types';

export function writeVarInt(value: number): Buffer {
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

/** Returns [value, bytesRead] or null if the buffer does not yet hold a full VarInt. */
export function readVarInt(buf: Buffer, offset = 0): [number, number] | null {
  let result = 0;
  for (let i = 0; i < 5; i++) {
    if (offset + i >= buf.length) return null;
    const b = buf[offset + i];
    result |= (b & 0x7f) << (7 * i);
    if ((b & 0x80) === 0) return [result | 0, i + 1];
  }
  throw new Error('VarInt слишком длинный');
}

function packet(id: number, payload: Buffer): Buffer {
  const body = Buffer.concat([writeVarInt(id), payload]);
  return Buffer.concat([writeVarInt(body.length), body]);
}

function mcString(s: string): Buffer {
  const b = Buffer.from(s, 'utf8');
  return Buffer.concat([writeVarInt(b.length), b]);
}

export function handshakePacket(host: string, port: number, protocol = -1): Buffer {
  const portBuf = Buffer.alloc(2);
  portBuf.writeUInt16BE(port);
  return packet(0x00, Buffer.concat([writeVarInt(protocol), mcString(host), portBuf, writeVarInt(1)]));
}

/** Flattens a chat component (string / {text, extra}) into plain text without formatting codes. */
export function chatToText(c: unknown): string {
  if (typeof c === 'string') return c.replace(/§./g, '');
  if (Array.isArray(c)) return c.map(chatToText).join('');
  if (c && typeof c === 'object') {
    const o = c as { text?: unknown; translate?: unknown; extra?: unknown[] };
    return chatToText(o.text ?? o.translate ?? '') + (o.extra ? o.extra.map(chatToText).join('') : '');
  }
  return '';
}

async function resolveSrv(host: string): Promise<{ host: string; port: number } | null> {
  try {
    const recs = await dns.resolveSrv(`_minecraft._tcp.${host}`);
    if (recs.length) return { host: recs[0].name, port: recs[0].port };
  } catch {
    /* no SRV */
  }
  return null;
}

export async function pingServer(host: string, port: number, timeoutMs = 5000): Promise<ServerStatus> {
  const base: ServerStatus = { online: false, configured: host.length > 0, host, port };
  if (!host) return { ...base, error: 'Адрес сервера не настроен' };
  let target = { host, port };
  if (port === 25565 && !net.isIP(host)) target = (await resolveSrv(host)) ?? target;

  return new Promise((resolve) => {
    const started = Date.now();
    const sock = net.createConnection({ host: target.host, port: target.port });
    let buf = Buffer.alloc(0);
    let done = false;
    const finish = (s: ServerStatus) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve(s);
    };
    sock.setTimeout(timeoutMs, () => finish({ ...base, error: 'Сервер не отвечает' }));
    sock.on('error', (e) => finish({ ...base, error: e.message }));
    sock.on('connect', () => {
      sock.write(Buffer.concat([handshakePacket(host, port), packet(0x00, Buffer.alloc(0))]));
    });
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > 4 * 1024 * 1024) return finish({ ...base, error: 'Слишком большой ответ' });
      try {
        const len = readVarInt(buf);
        if (!len || buf.length < len[0] + len[1]) return;
        let off = len[1];
        const id = readVarInt(buf, off)!;
        off += id[1];
        if (id[0] !== 0x00) return finish({ ...base, error: 'Неожиданный ответ сервера' });
        const sl = readVarInt(buf, off)!;
        off += sl[1];
        const json = JSON.parse(buf.subarray(off, off + sl[0]).toString('utf8'));
        const favicon = typeof json.favicon === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=\s]+$/.test(json.favicon) ? json.favicon : null;
        finish({
          ...base,
          online: true,
          versionName: typeof json.version?.name === 'string' ? json.version.name.slice(0, 64) : undefined,
          protocol: typeof json.version?.protocol === 'number' ? json.version.protocol : undefined,
          playersOnline: typeof json.players?.online === 'number' ? json.players.online : undefined,
          playersMax: typeof json.players?.max === 'number' ? json.players.max : undefined,
          motd: chatToText(json.description).slice(0, 300),
          favicon,
          latencyMs: Date.now() - started
        });
      } catch (e) {
        finish({ ...base, error: e instanceof Error ? e.message : 'Ошибка протокола' });
      }
    });
  });
}
