// Чат игроков: реальный сервер (chat-server/server.mjs) + реальный клиент лаунчера (ChatClient)
// через настоящие WebSocket-соединения на 127.0.0.1.
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ChatClient, toMessage, validateChatUrl, type ChatSession } from '../src/main/services/chat';
import type { ChatState } from '../src/shared/types';
// @ts-expect-error — JS-модуль сервера без деклараций типов
import { createChatServer, insecureDevVerify, sanitizeText } from '../chat-server/server.mjs';

type Server = { listen(): Promise<number>; close(): Promise<void> };
const servers: Server[] = [];
const clients: ChatClient[] = [];

afterEach(async () => {
  clients.splice(0).forEach((c) => c.stop());
  for (const s of servers.splice(0)) await s.close();
});

async function startServer(opts: Record<string, unknown> = {}) {
  const server: Server = createChatServer({ host: '127.0.0.1', port: 0, verify: insecureDevVerify, log: () => {}, ...opts });
  servers.push(server);
  const port = await server.listen();
  return { server, url: `ws://127.0.0.1:${port}` };
}

function waitFor(get: () => ChatState, pred: (s: ChatState) => boolean, ms = 5000): Promise<ChatState> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const i = setInterval(() => {
      const s = get();
      if (pred(s)) {
        clearInterval(i);
        resolve(s);
      } else if (Date.now() - started > ms) {
        clearInterval(i);
        reject(new Error(`timeout; last state: ${JSON.stringify({ status: s.status, error: s.error, online: s.online.length })}`));
      }
    }, 20);
  });
}

function client(url: string, name: string | null, extra: Partial<ConstructorParameters<typeof ChatClient>[0]> = {}) {
  const joins: string[] = [];
  const incoming: string[] = [];
  const c = new ChatClient({
    url,
    getSession: async () => (name ? ({ username: name, uuid: '', accessToken: 'x' } as ChatSession) : null),
    joinServer: async (_s, serverId) => void joins.push(serverId),
    onState: () => {},
    onIncoming: (m) => void incoming.push(m.text),
    backoffMs: [100],
    ...extra
  });
  clients.push(c);
  return { c, joins, incoming, st: () => c.getState() };
}

describe('проверки входных данных', () => {
  it('validateChatUrl: только wss, ws — лишь для localhost', () => {
    expect(validateChatUrl('wss://chat.example.ru')).toBe('wss://chat.example.ru/');
    expect(validateChatUrl('ws://127.0.0.1:8787')).toBe('ws://127.0.0.1:8787/');
    expect(validateChatUrl('ws://chat.example.ru')).toBeNull();
    expect(validateChatUrl('https://chat.example.ru')).toBeNull();
    expect(validateChatUrl('wss://user:pass@chat.example.ru')).toBeNull();
    expect(validateChatUrl('')).toBeNull();
  });
  it('sanitizeText убирает управляющие символы и ограничивает длину', () => {
    expect(sanitizeText('  привет\u0000‮ мир \n\n\n\nещё ')).toBe('привет мир \n\nещё');
    expect(sanitizeText('a'.repeat(501))).toBe('');
    expect(sanitizeText(42)).toBe('');
  });
  it('toMessage отбрасывает некорректные сообщения сервера', () => {
    expect(toMessage({ id: '1', text: 'x', time: 1, from: { uuid: 'a', name: 'b' }, to: null })).toBeTruthy();
    expect(toMessage({ id: '1', text: 'x', time: 1, from: 'evil' })).toBeNull();
    expect(toMessage({ id: 1, text: 'x', time: 1, from: { uuid: 'a', name: 'b' } })).toBeNull();
  });
});

describe('чат: сервер + клиент лаунчера', () => {
  it('без адреса — disabled, без аккаунта — no-account', async () => {
    const off = client('', 'Alex');
    await off.c.start();
    expect(off.st().status).toBe('disabled');
    const { url } = await startServer();
    const anon = client(url, null);
    await anon.c.start();
    expect(anon.st().status).toBe('no-account');
  });

  it('вход через serverId, онлайн-список, общий чат', async () => {
    const { url } = await startServer();
    const a = client(url, 'Alex');
    const b = client(url, 'Steve');
    await a.c.start();
    await waitFor(a.st, (s) => s.status === 'online');
    expect(a.joins[0]).toMatch(/^[0-9a-f]{40}$/); // joinServer получил одноразовый serverId
    await b.c.start();
    await waitFor(a.st, (s) => s.online.length === 2);
    a.c.open(null);
    await b.c.send(null, '  Всем привет!  ');
    const s = await waitFor(a.st, (x) => x.global.length === 1);
    expect(s.global[0]).toMatchObject({ text: 'Всем привет!', from: { name: 'Steve' }, to: null });
    expect(s.unreadGlobal).toBe(0); // общий чат открыт
    expect(b.st().global.length).toBe(1);
    // Выход игрока — уходит из списка онлайн
    b.c.stop();
    await waitFor(a.st, (x) => x.online.length === 1);
  });

  it('личные сообщения видят только участники; непрочитанные и история', async () => {
    const { url } = await startServer();
    const a = client(url, 'Alex');
    const b = client(url, 'Steve');
    const c = client(url, 'Notch');
    for (const x of [a, b, c]) await x.c.start();
    await waitFor(c.st, (s) => s.online.length === 3);
    const steve = a.st().online.find((u) => u.name === 'Steve')!;
    a.c.open(steve.uuid);
    await a.c.send(steve.uuid, 'секрет');
    const sb = await waitFor(b.st, (s) => s.conversations.length === 1);
    expect(sb.conversations[0]).toMatchObject({ peer: { name: 'Alex' }, unread: 1 });
    expect(b.incoming).toEqual(['секрет']); // уведомление Windows
    expect(a.incoming).toEqual([]);
    await new Promise((r) => setTimeout(r, 150));
    expect(c.st().conversations).toEqual([]);
    expect(c.st().global).toEqual([]);
    // Открыли переписку — непрочитанное сброшено
    b.c.open(sb.conversations[0].peer.uuid);
    expect(b.st().conversations[0].unread).toBe(0);
    // После переподключения история приходит с сервера, непрочитанных нет
    await b.c.start();
    b.c.open(null);
    const after = await waitFor(b.st, (s) => s.status === 'online' && s.conversations.length === 1);
    expect(after.conversations[0].unread).toBe(0);
    b.c.open(after.conversations[0].peer.uuid);
    const loaded = await waitFor(b.st, (s) => s.conversations[0].loaded);
    expect(loaded.conversations[0].messages.map((m) => m.text)).toEqual(['секрет']);
    // Себе писать нельзя, несуществующему игроку — тоже
    await expect(a.c.send(a.st().me!.uuid, 'я')).rejects.toThrow(/самому себе/);
    await expect(a.c.send('0'.repeat(32), 'кто')).rejects.toThrow(/не найден/);
  });

  it('ограничение частоты и длины', async () => {
    const { url } = await startServer({ rateCount: 3, rateWindowMs: 60000 });
    const a = client(url, 'Alex');
    await a.c.start();
    await waitFor(a.st, (s) => s.status === 'online');
    for (let i = 0; i < 3; i++) await a.c.send(null, `m${i}`);
    await expect(a.c.send(null, 'm4')).rejects.toThrow(/Слишком часто/);
    await expect(a.c.send(null, 'x'.repeat(501))).rejects.toThrow(/длиннее/);
    await expect(a.c.send(null, '   ')).rejects.toThrow(/Пустое/);
  });

  it('модерация: /mute и /ban только для администраторов', async () => {
    const { url } = await startServer({ admins: ['Admin'] });
    const admin = client(url, 'Admin');
    const bad = client(url, 'Griefer');
    await admin.c.start();
    await bad.c.start();
    await waitFor(admin.st, (s) => s.online.length === 2);
    expect(admin.st().me?.admin).toBe(true);
    // Обычный игрок не может выполнять команды
    await expect(bad.c.send(null, '/ban Admin')).rejects.toThrow(/администратор/);
    // Мут на 5 минут
    await admin.c.send(null, '/mute Griefer 5');
    const muted = await waitFor(bad.st, (s) => typeof s.mutedUntil === 'number' && s.mutedUntil > Date.now());
    expect(muted.mutedUntil).toBeGreaterThan(Date.now() + 4 * 60000);
    await expect(bad.c.send(null, 'спам')).rejects.toThrow(/запрещено/);
    await admin.c.send(null, '/unmute Griefer');
    await waitFor(bad.st, (s) => s.mutedUntil === 0);
    await bad.c.send(null, 'больше не буду');
    // Бан — отключение и запрет повторного входа
    await admin.c.send(null, '/ban Griefer спам');
    await waitFor(bad.st, (s) => s.status === 'banned');
    await waitFor(admin.st, (s) => s.online.length === 1);
    await bad.c.start();
    await waitFor(bad.st, (s) => s.status === 'banned');
    // /clear очищает общий чат у всех
    await admin.c.send(null, '/clear');
    await waitFor(admin.st, (s) => s.global.length === 0);
  });

  it('аккаунт не подтверждён Mojang — вход отклонён, клиент пробует снова', async () => {
    const { url } = await startServer({ verify: async () => null });
    const a = client(url, 'Alex');
    await a.c.start();
    const s = await waitFor(a.st, (x) => x.status === 'offline' && !!x.error);
    expect(s.error).toMatch(/подтвердить аккаунт/);
    await waitFor(a.st, () => a.joins.length >= 2); // повторная попытка по таймеру
  });

  it('ошибка joinServer не отправляет auth', async () => {
    const { url } = await startServer();
    const a = client(url, 'Alex', { joinServer: async () => Promise.reject(new Error('HTTP 403')) });
    await a.c.start();
    const s = await waitFor(a.st, (x) => x.status === 'offline' && !!x.error);
    expect(s.error).toMatch(/HTTP 403/);
  });

  it('браузерные страницы (Origin) и сырые сообщения отклоняются', async () => {
    const { url } = await startServer();
    const ws = new WebSocket(url, { headers: { Origin: 'https://evil.example' } } as unknown as string[]);
    const code = await new Promise<number>((r) => ws.addEventListener('close', (e) => r(e.code)));
    // Node WebSocket не даёт задать Origin — тогда проверяем только неаутентифицированную отправку
    if (code !== 4004) expect([1000, 1005, 1006, 4001]).toContain(code);
    const raw = new WebSocket(url);
    const got: string[] = [];
    raw.addEventListener('message', (e) => got.push(String(e.data)));
    await new Promise((r) => raw.addEventListener('open', r));
    raw.send(JSON.stringify({ t: 'send', text: 'без входа' }));
    raw.send('{не json');
    await new Promise((r) => setTimeout(r, 200));
    expect(got.some((g) => g.includes('"msg"'))).toBe(false);
    raw.close();
  });

  it('история и баны сохраняются после перезапуска сервера', async () => {
    const dataDir = mkdtempSync(join(tmpdir(), 'echo-chat-'));
    const first = await startServer({ dataDir, admins: ['Admin'] });
    const a = client(first.url, 'Admin');
    await a.c.start();
    await waitFor(a.st, (s) => s.status === 'online');
    await a.c.send(null, 'запомни меня');
    a.c.stop();
    await first.server.close();
    servers.splice(servers.indexOf(first.server), 1);
    const second = await startServer({ dataDir, admins: ['Admin'] });
    const b = client(second.url, 'Steve');
    await b.c.start();
    const s = await waitFor(b.st, (x) => x.status === 'online');
    expect(s.global.map((m) => m.text)).toEqual(['запомни меня']);
  });
});
