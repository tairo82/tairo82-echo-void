// Клиент чата игроков (общий чат + личные сообщения) для main-процесса.
// Работает поверх WebSocket с сервером из папки chat-server/. Личность подтверждается
// через Mojang session server: лаунчер вызывает `session/minecraft/join` со своим токеном,
// сервер чата проверяет `hasJoined`. Сам токен серверу чата не передаётся.
// Модуль не зависит от Electron, поэтому тестируется в Node.
import type { ChatConversation, ChatMessage, ChatState, ChatUser } from '../../shared/types';

export interface ChatSession {
  username: string;
  uuid: string;
  accessToken: string;
}

export interface ChatClientOptions {
  url: string;
  /** Текущая сессия Minecraft или null, если пользователь не вошёл в аккаунт. */
  getSession(): Promise<ChatSession | null>;
  /** Вызов Mojang `session/minecraft/join` (подтверждение, что игрок владеет аккаунтом). */
  joinServer(session: ChatSession, serverId: string): Promise<void>;
  onState(state: ChatState): void;
  /** Новое личное сообщение, которое пользователь сейчас не видит (для уведомления Windows). */
  onIncoming?(m: ChatMessage): void;
  WebSocketImpl?: typeof WebSocket;
  /** Задержки переподключения, мс */
  backoffMs?: number[];
  log?(level: 'info' | 'warn' | 'error', text: string): void;
}

const GLOBAL_KEEP = 300;
const DM_KEEP = 200;
const MAX_TEXT = 500;
const UUID_RE = /^[0-9a-f]{32}$/;

/** Разрешены только wss://, а ws:// — лишь для локального тестового сервера. */
export function validateChatUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.username || u.password) return null;
    if (u.protocol === 'wss:') return u.toString();
    if (u.protocol === 'ws:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) return u.toString();
  } catch {
    /* invalid */
  }
  return null;
}

function isUser(v: unknown): v is ChatUser {
  return !!v && typeof v === 'object' && typeof (v as ChatUser).uuid === 'string' && typeof (v as ChatUser).name === 'string';
}

/** Сообщения от сервера считаются недоверенными данными: проверяем форму и ограничиваем размер. */
export function toMessage(v: unknown): ChatMessage | null {
  if (!v || typeof v !== 'object') return null;
  const m = v as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.text !== 'string' || typeof m.time !== 'number' || !isUser(m.from)) return null;
  if (m.to !== null && m.to !== undefined && !isUser(m.to)) return null;
  return {
    id: m.id.slice(0, 64),
    from: { uuid: m.from.uuid.slice(0, 32), name: m.from.name.slice(0, 16) },
    to: m.to ? { uuid: (m.to as ChatUser).uuid.slice(0, 32), name: (m.to as ChatUser).name.slice(0, 16) } : null,
    text: m.text.slice(0, MAX_TEXT),
    time: m.time
  };
}

interface Pending {
  resolve(): void;
  reject(e: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

export class ChatClient {
  private ws: WebSocket | null = null;
  private state: ChatState;
  private conv = new Map<string, ChatConversation>();
  private pending = new Map<string, Pending>();
  private viewing: string | null | false = false;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private generation = 0;
  private nonce = 0;

  constructor(private opts: ChatClientOptions) {
    this.state = this.blank(validateChatUrl(opts.url) ? 'offline' : 'disabled');
  }

  private blank(status: ChatState['status']): ChatState {
    return { status, me: null, online: [], global: [], unreadGlobal: 0, conversations: [], mutedUntil: 0 };
  }

  getState(): ChatState {
    return { ...this.state, conversations: this.sortedConversations() };
  }

  private sortedConversations(): ChatConversation[] {
    return [...this.conv.values()].sort((a, b) => b.lastTime - a.lastTime);
  }

  private emit(now = false) {
    if (now) {
      if (this.emitTimer) clearTimeout(this.emitTimer);
      this.emitTimer = null;
      this.opts.onState(this.getState());
      return;
    }
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      this.opts.onState(this.getState());
    }, 50);
  }

  private log(level: 'info' | 'warn' | 'error', text: string) {
    this.opts.log?.(level, `Чат: ${text}`);
  }

  /** Подключиться (или переподключиться, например после смены аккаунта). */
  async start(): Promise<void> {
    this.stopInternal();
    const url = validateChatUrl(this.opts.url);
    if (!url) {
      this.state = this.blank('disabled');
      return this.emit(true);
    }
    this.stopped = false;
    this.attempt = 0;
    await this.connect();
  }

  stop(): void {
    this.stopInternal();
    if (this.state.status !== 'disabled') this.state = { ...this.state, status: 'offline', retryInMs: undefined };
    this.emit(true);
  }

  private stopInternal() {
    this.stopped = true;
    this.generation++;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const ws = this.ws;
    this.ws = null;
    try {
      ws?.close(1000, 'bye');
    } catch {
      /* ignore */
    }
    this.failPending(new Error('Нет соединения с чатом'));
  }

  private failPending(e: Error) {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(e);
    }
    this.pending.clear();
  }

  private scheduleRetry(error?: string) {
    if (this.stopped) return;
    const steps = this.opts.backoffMs ?? [2000, 5000, 10000, 30000, 60000];
    const delay = steps[Math.min(this.attempt, steps.length - 1)];
    this.attempt++;
    this.state = { ...this.state, status: 'offline', error, retryInMs: delay };
    this.emit(true);
    const gen = this.generation;
    this.retryTimer = setTimeout(() => {
      if (gen === this.generation && !this.stopped) void this.connect();
    }, delay);
  }

  private async connect(): Promise<void> {
    const gen = this.generation;
    let session: ChatSession | null;
    try {
      session = await this.opts.getSession();
    } catch (e) {
      if (gen !== this.generation) return;
      return this.scheduleRetry(e instanceof Error ? e.message : String(e));
    }
    if (gen !== this.generation) return;
    if (!session) {
      this.state = this.blank('no-account');
      return this.emit(true);
    }
    this.state = { ...this.state, status: 'connecting', error: undefined, retryInMs: undefined };
    this.emit(true);
    const WS = this.opts.WebSocketImpl ?? WebSocket;
    let ws: WebSocket;
    try {
      ws = new WS(validateChatUrl(this.opts.url)!);
    } catch (e) {
      return this.scheduleRetry(e instanceof Error ? e.message : String(e));
    }
    this.ws = ws;
    let fatal: string | null = null;
    ws.addEventListener('message', (ev) => {
      if (gen !== this.generation) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'error' && (msg.code === 'banned' || msg.code === 'auth_failed')) fatal = String(msg.code);
      void this.onMessage(ws, session!, msg);
    });
    ws.addEventListener('close', (ev) => {
      if (gen !== this.generation) return;
      this.ws = null;
      this.failPending(new Error('Соединение с чатом потеряно'));
      if (fatal === 'banned' || ev.code === 4003) {
        this.stopped = true;
        this.state = { ...this.state, status: 'banned', online: [], retryInMs: undefined };
        return this.emit(true);
      }
      const reason = this.state.error ?? (ev.code === 1006 ? 'Сервер чата недоступен' : `Соединение закрыто (${ev.code})`);
      this.state = { ...this.state, online: [] };
      this.scheduleRetry(reason);
    });
    ws.addEventListener('error', () => {
      /* обработается в close */
    });
  }

  private async onMessage(ws: WebSocket, session: ChatSession, msg: Record<string, unknown>) {
    switch (msg.t) {
      case 'hello': {
        const serverId = String(msg.serverId ?? '');
        if (!/^[0-9a-f]{40}$/.test(serverId)) return ws.close(4000, 'bad hello');
        try {
          await this.opts.joinServer(session, serverId);
        } catch (e) {
          this.state = { ...this.state, error: `Не удалось подтвердить аккаунт: ${e instanceof Error ? e.message : e}` };
          return ws.close(4000, 'join failed');
        }
        if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'auth', username: session.username }));
        return;
      }
      case 'welcome': {
        this.attempt = 0;
        const me = msg.me as ChatState['me'];
        if (!isUser(me)) return;
        this.conv.clear();
        for (const c of Array.isArray(msg.conversations) ? msg.conversations : []) {
          const peer = (c as { peer?: unknown }).peer;
          if (!isUser(peer) || !UUID_RE.test(peer.uuid)) continue;
          const last = toMessage((c as { last?: unknown }).last);
          const unread = Number((c as { unread?: unknown }).unread) || 0;
          this.conv.set(peer.uuid, { peer, messages: last ? [last] : [], unread, loaded: false, lastTime: last?.time ?? 0 });
        }
        const global = (Array.isArray(msg.global) ? msg.global : []).map(toMessage).filter((m): m is ChatMessage => !!m);
        this.state = {
          status: 'online',
          me: { uuid: me.uuid, name: me.name, admin: !!me.admin },
          online: (Array.isArray(msg.online) ? msg.online : []).filter(isUser),
          global,
          unreadGlobal: 0,
          conversations: [],
          mutedUntil: typeof msg.mutedUntil === 'number' || msg.mutedUntil === null ? (msg.mutedUntil as number | null) : 0
        };
        this.log('info', `подключено как ${me.name}`);
        if (typeof this.viewing === 'string') this.loadConversation(this.viewing);
        return this.emit(true);
      }
      case 'msg': {
        const m = toMessage(msg.m);
        if (m) this.addMessage(m);
        return;
      }
      case 'history': {
        const peer = String(msg.with ?? '');
        const c = this.conv.get(peer);
        if (!c) return;
        const list = (Array.isArray(msg.messages) ? msg.messages : []).map(toMessage).filter((m): m is ChatMessage => !!m);
        const ids = new Set(list.map((m) => m.id));
        c.messages = [...list, ...c.messages.filter((m) => !ids.has(m.id) && m.time > (list[list.length - 1]?.time ?? 0))].slice(-DM_KEEP);
        c.loaded = true;
        return this.emit();
      }
      case 'presence': {
        const user = msg.user;
        if (!isUser(user)) return;
        const rest = this.state.online.filter((u) => u.uuid !== user.uuid);
        this.state = { ...this.state, online: msg.online ? [...rest, user] : rest };
        return this.emit();
      }
      case 'ack': {
        const p = this.pending.get(String(msg.nonce));
        if (p) {
          clearTimeout(p.timer);
          this.pending.delete(String(msg.nonce));
          p.resolve();
        }
        return;
      }
      case 'error': {
        const text = typeof msg.message === 'string' ? msg.message.slice(0, 300) : 'Ошибка чата';
        if (msg.code === 'muted') this.state = { ...this.state, mutedUntil: typeof msg.until === 'number' ? msg.until : null };
        const p = msg.nonce !== undefined ? this.pending.get(String(msg.nonce)) : undefined;
        if (p) {
          clearTimeout(p.timer);
          this.pending.delete(String(msg.nonce));
          p.reject(new Error(text));
        } else if (this.state.status !== 'online') {
          this.state = { ...this.state, error: text };
        } else {
          this.addSystem(text);
        }
        return this.emit();
      }
      case 'system':
        if (typeof msg.text === 'string') this.addSystem(msg.text.slice(0, 500));
        return;
      case 'muted':
        this.state = { ...this.state, mutedUntil: msg.until === null ? null : Number(msg.until) || 0 };
        this.addSystem(msg.until === 0 ? 'Вам снова разрешено писать в чат' : 'Администратор запретил вам писать в чат');
        return;
      case 'cleared':
        this.state = { ...this.state, global: [], unreadGlobal: 0 };
        return this.emit();
      default:
        return;
    }
  }

  private addSystem(text: string) {
    const m: ChatMessage = { id: `sys-${Date.now()}-${this.nonce++}`, from: { uuid: '', name: '' }, to: null, text, time: Date.now(), system: true };
    this.state = { ...this.state, global: [...this.state.global, m].slice(-GLOBAL_KEEP) };
    this.emit();
  }

  private addMessage(m: ChatMessage) {
    const me = this.state.me?.uuid;
    if (!m.to) {
      if (this.state.global.some((x) => x.id === m.id)) return;
      const unread = this.viewing === null || m.from.uuid === me ? this.state.unreadGlobal : this.state.unreadGlobal + 1;
      this.state = { ...this.state, global: [...this.state.global, m].slice(-GLOBAL_KEEP), unreadGlobal: unread };
      return this.emit();
    }
    const peer = m.from.uuid === me ? m.to : m.from;
    const c = this.conv.get(peer.uuid) ?? { peer, messages: [], unread: 0, loaded: false, lastTime: 0 };
    c.peer = peer;
    if (!c.messages.some((x) => x.id === m.id)) c.messages = [...c.messages, m].slice(-DM_KEEP);
    c.lastTime = m.time;
    if (m.from.uuid !== me) {
      if (this.viewing === peer.uuid) this.sendRaw({ t: 'read', with: peer.uuid });
      else {
        c.unread++;
        this.opts.onIncoming?.(m);
      }
    }
    this.conv.set(peer.uuid, c);
    this.emit();
  }

  private sendRaw(obj: unknown): boolean {
    if (!this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  }

  private loadConversation(peer: string) {
    const c = this.conv.get(peer);
    if (c && !c.loaded) this.sendRaw({ t: 'history', with: peer });
    if (c && c.unread) {
      c.unread = 0;
      this.sendRaw({ t: 'read', with: peer });
    }
  }

  /** Отметить, что открыто в интерфейсе (влияет на счётчики непрочитанного). */
  open(peer: string | null | false): void {
    if (peer !== null && peer !== false && !UUID_RE.test(peer)) throw new Error('Некорректный игрок');
    this.viewing = peer;
    if (peer === null) this.state = { ...this.state, unreadGlobal: 0 };
    else if (peer !== false) {
      if (!this.conv.has(peer)) {
        const u = this.state.online.find((x) => x.uuid === peer);
        if (!u) throw new Error('Игрок не найден');
        this.conv.set(peer, { peer: u, messages: [], unread: 0, loaded: false, lastTime: Date.now() });
      }
      this.loadConversation(peer);
    }
    this.emit();
  }

  send(to: string | null, text: string): Promise<void> {
    if (to !== null && (typeof to !== 'string' || !UUID_RE.test(to))) return Promise.reject(new Error('Некорректный получатель'));
    if (typeof text !== 'string') return Promise.reject(new Error('Пустое сообщение'));
    const clean = text.replace(/\r\n?/g, '\n').trim();
    if (!clean) return Promise.reject(new Error('Пустое сообщение'));
    if (clean.length > MAX_TEXT) return Promise.reject(new Error(`Сообщение длиннее ${MAX_TEXT} символов`));
    if (this.state.status !== 'online') return Promise.reject(new Error('Нет соединения с чатом'));
    const nonce = String(++this.nonce);
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(nonce);
        reject(new Error('Сервер чата не ответил'));
      }, 10000);
      this.pending.set(nonce, { resolve, reject, timer });
      if (!this.sendRaw({ t: 'send', to, text: clean, nonce })) {
        clearTimeout(timer);
        this.pending.delete(nonce);
        reject(new Error('Нет соединения с чатом'));
      }
    });
  }
}
