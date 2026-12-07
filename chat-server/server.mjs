// Сервер чата лаунчера «Эхо Пустоты».
//
// Общий чат и личные сообщения между игроками. Личность игрока подтверждается так же,
// как это делает сервер Minecraft в online-mode: лаунчер вызывает Mojang
// `session/minecraft/join` со своим токеном, а этот сервер проверяет его через
// `session/minecraft/hasJoined`. Токены игроков сюда НЕ передаются.
//
// Запуск:  PORT=8787 ADMINS=Ник1,Ник2 node server.mjs      (подробнее — docs/CHAT.md)
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';

export const PROTOCOL_VERSION = 1;
const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const UUID_RE = /^[0-9a-f]{32}$/;
const MAX_TEXT = 500;
const GLOBAL_KEEP = 300;
const DM_KEEP = 200;
const HISTORY_SEND = 100;

/** Проверка через официальный session server Mojang (как в online-mode сервере Minecraft). */
export async function mojangVerify(username, serverId) {
  const url = `https://sessionserver.mojang.com/session/minecraft/hasJoined?username=${encodeURIComponent(username)}&serverId=${encodeURIComponent(serverId)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (res.status !== 200) return null;
  const j = await res.json();
  if (!j || typeof j.id !== 'string' || typeof j.name !== 'string' || !UUID_RE.test(j.id)) return null;
  return { uuid: j.id, name: j.name };
}

/** ТОЛЬКО для локальных тестов: доверяет присланному нику. Включается лишь на 127.0.0.1. */
export async function insecureDevVerify(username) {
  return { uuid: createHash('md5').update(`dev:${username}`).digest('hex'), name: username };
}

export function sanitizeText(input) {
  if (typeof input !== 'string') return '';
  let s = input.normalize('NFC').replace(/\r\n?/g, '\n');
  // Убираем управляющие символы (кроме перевода строки) и невидимые символы направления текста.
  s = s.replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g, '');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s.length > MAX_TEXT ? '' : s;
}

const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
const newId = () => randomBytes(9).toString('base64url');

export function createChatServer(opts = {}) {
  const host = opts.host ?? '0.0.0.0';
  const port = opts.port ?? 8787;
  const dataDir = opts.dataDir ? resolve(opts.dataDir) : null;
  const verify = opts.verify ?? mojangVerify;
  const adminNames = new Set((opts.admins ?? []).map((n) => n.toLowerCase()));
  const trustProxy = !!opts.trustProxy;
  const maxPerIp = opts.maxPerIp ?? 4;
  const rate = { count: opts.rateCount ?? 6, windowMs: opts.rateWindowMs ?? 10000 };
  const log = opts.log ?? ((...a) => console.log(new Date().toISOString(), ...a));

  // ---------- Состояние ----------
  let state = { users: {}, global: [], dms: {}, unread: {}, banned: {}, muted: {} };
  const stateFile = dataDir ? join(dataDir, 'state.json') : null;
  if (stateFile && existsSync(stateFile)) {
    try {
      state = { ...state, ...JSON.parse(readFileSync(stateFile, 'utf8')) };
    } catch (e) {
      log('Не удалось прочитать state.json, начинаем с пустого состояния:', e.message);
    }
  }
  let saveTimer = null;
  const saveNow = () => {
    if (!stateFile) return;
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(`${stateFile}.tmp`, JSON.stringify(state));
    renameSync(`${stateFile}.tmp`, stateFile);
  };
  const save = () => {
    if (!stateFile || saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        saveNow();
      } catch (e) {
        log('Ошибка сохранения:', e.message);
      }
    }, 1000);
  };

  /** uuid → Set<ws> */
  const online = new Map();
  const perIp = new Map();

  const userPublic = (uuid) => ({ uuid, name: state.users[uuid]?.name ?? '?' });
  const isAdmin = (uuid) => adminNames.has((state.users[uuid]?.name ?? '').toLowerCase());
  const findByName = (name) => Object.values(state.users).find((u) => u.name.toLowerCase() === String(name).toLowerCase());
  const activeUntil = (rec) => rec && (rec.until === null || rec.until > Date.now());

  const sendTo = (ws, obj) => {
    if (ws.readyState === 1) ws.send(JSON.stringify(obj));
  };
  const sendUser = (uuid, obj) => online.get(uuid)?.forEach((ws) => sendTo(ws, obj));
  const broadcast = (obj) => online.forEach((set) => set.forEach((ws) => sendTo(ws, obj)));
  const onlineList = () => [...online.keys()].map(userPublic);

  function conversationsFor(uuid) {
    const out = [];
    for (const [key, msgs] of Object.entries(state.dms)) {
      const [a, b] = key.split(':');
      if (a !== uuid && b !== uuid) continue;
      const peer = a === uuid ? b : a;
      out.push({ peer: userPublic(peer), last: msgs[msgs.length - 1] ?? null, unread: state.unread[uuid]?.[peer] ?? 0 });
    }
    return out.sort((x, y) => (y.last?.time ?? 0) - (x.last?.time ?? 0));
  }

  function system(ws, text) {
    sendTo(ws, { t: 'system', text });
  }

  function kickUser(uuid, reason) {
    online.get(uuid)?.forEach((ws) => {
      sendTo(ws, { t: 'error', code: 'banned', message: reason });
      ws.close(4003, 'banned');
    });
  }

  function handleCommand(ws, me, text, nonce) {
    const [cmd, target, ...rest] = text.slice(1).split(/\s+/);
    if (!isAdmin(me)) return sendTo(ws, { t: 'error', code: 'forbidden', message: 'Команды доступны только администраторам', nonce });
    sendTo(ws, { t: 'ack', nonce });
    const help = 'Команды: /mute <ник> [минут] · /unmute <ник> · /ban <ник> [причина] · /unban <ник> · /clear';
    if (cmd === 'help') return system(ws, help);
    if (cmd === 'clear') {
      state.global = [];
      save();
      broadcast({ t: 'cleared' });
      return;
    }
    const u = target && findByName(target);
    if (!u) return system(ws, target ? `Игрок ${target} ещё не заходил в чат` : help);
    switch (cmd) {
      case 'mute': {
        const minutes = Number(rest[0]);
        const until = Number.isFinite(minutes) && minutes > 0 ? Date.now() + minutes * 60000 : null;
        state.muted[u.uuid] = { until, by: userPublic(me).name };
        save();
        sendUser(u.uuid, { t: 'muted', until });
        return system(ws, `${u.name} лишён права писать ${until ? `на ${minutes} мин.` : 'бессрочно'}`);
      }
      case 'unmute':
        delete state.muted[u.uuid];
        save();
        sendUser(u.uuid, { t: 'muted', until: 0 });
        return system(ws, `${u.name} снова может писать`);
      case 'ban': {
        const reason = rest.join(' ').slice(0, 200) || 'Нарушение правил чата';
        state.banned[u.uuid] = { until: null, reason, by: userPublic(me).name };
        save();
        kickUser(u.uuid, `Вы заблокированы в чате: ${reason}`);
        return system(ws, `${u.name} заблокирован`);
      }
      case 'unban':
        delete state.banned[u.uuid];
        save();
        return system(ws, `${u.name} разблокирован`);
      default:
        return system(ws, help);
    }
  }

  function handleSend(ws, me, msg) {
    const text = sanitizeText(msg.text);
    if (!text) return sendTo(ws, { t: 'error', code: 'bad_text', message: `Пустое или слишком длинное сообщение (до ${MAX_TEXT} символов)`, nonce: msg.nonce });
    if (text.startsWith('/') && !msg.to) return handleCommand(ws, me, text, msg.nonce);
    const mute = state.muted[me];
    if (activeUntil(mute)) return sendTo(ws, { t: 'error', code: 'muted', message: 'Вам запрещено писать в чат', until: mute.until, nonce: msg.nonce });
    // Ограничение частоты
    const now = Date.now();
    ws.sent = (ws.sent ?? []).filter((t) => now - t < rate.windowMs);
    if (ws.sent.length >= rate.count) return sendTo(ws, { t: 'error', code: 'rate', message: 'Слишком часто. Подождите несколько секунд.', nonce: msg.nonce });
    ws.sent.push(now);

    const m = { id: newId(), from: userPublic(me), to: null, text, time: now };
    if (msg.to == null) {
      state.global.push(m);
      if (state.global.length > GLOBAL_KEEP) state.global.splice(0, state.global.length - GLOBAL_KEEP);
      save();
      broadcast({ t: 'msg', m });
      sendTo(ws, { t: 'ack', nonce: msg.nonce, id: m.id });
      return;
    }
    const to = String(msg.to);
    if (!UUID_RE.test(to) || !state.users[to]) return sendTo(ws, { t: 'error', code: 'no_user', message: 'Игрок не найден', nonce: msg.nonce });
    if (to === me) return sendTo(ws, { t: 'error', code: 'self', message: 'Нельзя написать самому себе', nonce: msg.nonce });
    m.to = userPublic(to);
    const key = pairKey(me, to);
    const list = (state.dms[key] ??= []);
    list.push(m);
    if (list.length > DM_KEEP) list.splice(0, list.length - DM_KEEP);
    const u = (state.unread[to] ??= {});
    u[me] = (u[me] ?? 0) + 1;
    save();
    sendUser(to, { t: 'msg', m });
    sendUser(me, { t: 'msg', m });
    sendTo(ws, { t: 'ack', nonce: msg.nonce, id: m.id });
  }

  function handleAuthed(ws, me, msg) {
    switch (msg.t) {
      case 'send':
        return handleSend(ws, me, msg);
      case 'history': {
        const peer = String(msg.with ?? '');
        if (!UUID_RE.test(peer)) return;
        return sendTo(ws, { t: 'history', with: peer, messages: (state.dms[pairKey(me, peer)] ?? []).slice(-HISTORY_SEND) });
      }
      case 'read': {
        const peer = String(msg.with ?? '');
        if (state.unread[me]?.[peer]) {
          delete state.unread[me][peer];
          save();
        }
        return;
      }
      case 'ping':
        return sendTo(ws, { t: 'pong' });
      default:
        return sendTo(ws, { t: 'error', code: 'bad_request', message: 'Неизвестная команда' });
    }
  }

  async function handleAuth(ws, msg) {
    if (ws.authing) return;
    const username = String(msg.username ?? '');
    if (!NAME_RE.test(username)) return ws.close(4001, 'bad username');
    ws.authing = true;
    let who = null;
    try {
      who = await verify(username, ws.serverId);
    } catch (e) {
      log('Ошибка проверки Mojang:', e.message);
      sendTo(ws, { t: 'error', code: 'auth_unavailable', message: 'Сервер авторизации Mojang недоступен, попробуйте позже' });
      return ws.close(4002, 'auth unavailable');
    }
    if (!who) {
      sendTo(ws, { t: 'error', code: 'auth_failed', message: 'Не удалось подтвердить аккаунт Minecraft' });
      return ws.close(4001, 'auth failed');
    }
    if (ws.readyState !== 1) return;
    const ban = state.banned[who.uuid];
    if (activeUntil(ban)) {
      sendTo(ws, { t: 'error', code: 'banned', message: `Вы заблокированы в чате: ${ban.reason}` });
      return ws.close(4003, 'banned');
    }
    clearTimeout(ws.authTimer);
    ws.user = who.uuid;
    const prevName = state.users[who.uuid]?.name;
    state.users[who.uuid] = { uuid: who.uuid, name: who.name, lastSeen: Date.now() };
    if (prevName !== who.name) save();
    const first = !online.has(who.uuid);
    if (first) online.set(who.uuid, new Set());
    online.get(who.uuid).add(ws);
    const mute = state.muted[who.uuid];
    sendTo(ws, {
      t: 'welcome',
      protocol: PROTOCOL_VERSION,
      me: { ...userPublic(who.uuid), admin: isAdmin(who.uuid) },
      online: onlineList(),
      global: state.global.slice(-HISTORY_SEND),
      conversations: conversationsFor(who.uuid),
      mutedUntil: activeUntil(mute) ? mute.until : 0
    });
    if (first) broadcast({ t: 'presence', user: userPublic(who.uuid), online: true });
    log(`Вход: ${who.name}`);
  }

  // ---------- Транспорт ----------
  const tls = opts.tlsCert && opts.tlsKey ? { cert: readFileSync(opts.tlsCert), key: readFileSync(opts.tlsKey) } : null;
  const httpServer = tls
    ? createHttpsServer(tls, (req, res) => res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Echo of the Void chat: WebSocket only'))
    : createHttpServer((req, res) => res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Echo of the Void chat: WebSocket only'));
  const wss = new WebSocketServer({ server: httpServer, maxPayload: 8 * 1024, clientTracking: true });

  wss.on('connection', (ws, req) => {
    // Браузерные страницы не должны подключаться к чату от имени игрока (лаунчер не шлёт Origin).
    if (req.headers.origin && !(opts.allowedOrigins ?? []).includes(req.headers.origin)) return ws.close(4004, 'origin');
    const ip = (trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()) || req.socket.remoteAddress || '?';
    const n = (perIp.get(ip) ?? 0) + 1;
    if (n > maxPerIp) return ws.close(4005, 'too many connections');
    perIp.set(ip, n);
    ws.isAlive = true;
    ws.serverId = randomBytes(20).toString('hex');
    ws.authTimer = setTimeout(() => ws.close(4001, 'auth timeout'), opts.authTimeoutMs ?? 15000);
    sendTo(ws, { t: 'hello', protocol: PROTOCOL_VERSION, serverId: ws.serverId });

    ws.on('pong', () => (ws.isAlive = true));
    ws.on('message', (data, isBinary) => {
      if (isBinary) return ws.close(1003, 'binary');
      let msg;
      try {
        msg = JSON.parse(data.toString('utf8'));
      } catch {
        return sendTo(ws, { t: 'error', code: 'bad_json', message: 'Некорректный JSON' });
      }
      if (!msg || typeof msg !== 'object') return;
      if (!ws.user) {
        if (msg.t === 'auth') void handleAuth(ws, msg);
        return;
      }
      handleAuthed(ws, ws.user, msg);
    });
    ws.on('close', () => {
      clearTimeout(ws.authTimer);
      const left = (perIp.get(ip) ?? 1) - 1;
      if (left <= 0) perIp.delete(ip);
      else perIp.set(ip, left);
      if (ws.user) {
        const set = online.get(ws.user);
        set?.delete(ws);
        if (set && set.size === 0) {
          online.delete(ws.user);
          if (state.users[ws.user]) state.users[ws.user].lastSeen = Date.now();
          broadcast({ t: 'presence', user: userPublic(ws.user), online: false });
        }
      }
    });
  });

  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, opts.heartbeatMs ?? 30000);

  return {
    wss,
    httpServer,
    listen: () =>
      new Promise((res) =>
        httpServer.listen(port, host, () => {
          const a = httpServer.address();
          res(typeof a === 'object' && a ? a.port : port);
        })
      ),
    close: () =>
      new Promise((res) => {
        clearInterval(heartbeat);
        clearTimeout(saveTimer);
        saveTimer = null;
        try {
          saveNow();
        } catch {
          /* ignore */
        }
        wss.clients.forEach((ws) => ws.terminate());
        wss.close(() => httpServer.close(() => res()));
      })
  };
}

// ---------- Запуск из командной строки ----------
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const env = process.env;
  const host = env.HOST ?? '0.0.0.0';
  const dev = env.INSECURE_DEV_AUTH === '1';
  if (dev && host !== '127.0.0.1') {
    console.error('INSECURE_DEV_AUTH разрешён только вместе с HOST=127.0.0.1 (локальные тесты).');
    process.exit(1);
  }
  const server = createChatServer({
    host,
    port: Number(env.PORT ?? 8787),
    dataDir: env.DATA_DIR ?? './data',
    admins: (env.ADMINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: env.TRUST_PROXY === '1',
    tlsCert: env.TLS_CERT,
    tlsKey: env.TLS_KEY,
    verify: dev ? insecureDevVerify : mojangVerify
  });
  const port = await server.listen();
  console.log(`Чат «Эхо Пустоты» слушает ${env.TLS_CERT ? 'wss' : 'ws'}://${host}:${port}${dev ? '  [ТЕСТОВЫЙ РЕЖИМ БЕЗ ПРОВЕРКИ]' : ''}`);
  const stop = () => void server.close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
