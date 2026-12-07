// Types shared by the main process, the preload bridge and the renderer.
// Keep this file free of runtime imports so both sides can use it.

export type Language = 'ru' | 'en';

export interface Settings {
  language: Language;
  minRamMb: number;
  maxRamMb: number;
  /** 'auto' = use the official Mojang Java runtime matching the version; otherwise absolute path to java(w).exe */
  javaPath: string;
  gameDir: string;
  autoUpdate: boolean;
  checkUpdatesOnStart: boolean;
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  hideOnLaunch: boolean;
  jvmArgs: string;
  resolutionWidth: number;
  resolutionHeight: number;
  fullscreen: boolean;
  autoConnect: boolean;
  activeAccountId: string | null;
  activeInstanceId: string;
}

export interface PublicAccount {
  id: string; // Minecraft profile UUID (no dashes)
  username: string;
  uuid: string; // dashed form for display
  skinUrl: string | null;
  /** 'ok' = tokens valid, 'expired' = refresh needed (will auto refresh), 'error' = re-login required */
  status: 'ok' | 'expired' | 'error';
  lastError?: string;
}

export interface ModSpec {
  /** Modrinth project slug or id */
  project: string;
  role: 'voice' | 'emotes' | 'library';
  /** Pinned Modrinth version id / version number, or 'latest' */
  version: string;
  required: boolean;
}

export interface InstanceDefinition {
  id: string;
  name: string;
  description: string;
  minecraftVersion: string;
  loader: { type: 'vanilla' } | { type: 'fabric'; version: string } | { type: 'neoforge'; version: string };
  server: { host: string; port: number };
  mods: ModSpec[];
  /** Release channels accepted for 'latest' mod resolution */
  modChannels: Array<'release' | 'beta' | 'alpha'>;
  accent?: string;
}

export interface ModStatus {
  project: string;
  projectId: string | null;
  title: string;
  role: ModSpec['role'];
  versionNumber: string | null;
  fileName: string | null;
  installed: boolean;
  compatible: boolean;
  dependencyOf?: string;
  error?: string;
}

export interface ModsReport {
  instanceId: string;
  minecraftVersion: string;
  loader: string;
  mods: ModStatus[];
  foreignFiles: string[];
  source: 'online' | 'lock';
}

export interface NewsItem {
  id: string;
  title: string;
  date: string; // ISO
  description: string;
  image: string | null;
  url: string | null;
  tag: string | null;
}

export interface ServerStatus {
  online: boolean;
  configured: boolean;
  host: string;
  port: number;
  versionName?: string;
  protocol?: number;
  playersOnline?: number;
  playersMax?: number;
  motd?: string;
  favicon?: string | null;
  latencyMs?: number;
  error?: string;
}

export type LaunchStage =
  | 'idle'
  | 'manifest'
  | 'version'
  | 'java'
  | 'client'
  | 'libraries'
  | 'loader'
  | 'assets'
  | 'mods'
  | 'verify'
  | 'launching'
  | 'running'
  | 'error';

export interface LaunchProgress {
  stage: LaunchStage;
  /** 0..1, or -1 if indeterminate */
  progress: number;
  done: number;
  total: number;
  bytesDone: number;
  bytesTotal: number;
  message?: string;
}

export interface GameState {
  running: boolean;
  pid?: number;
  instanceId?: string;
  exitCode?: number | null;
  error?: string;
}

export interface JavaInstall {
  path: string;
  version: string;
  major: number;
  source: 'mojang' | 'system' | 'custom';
  arch?: string;
}

export interface UpdateFile {
  url: string;
  sha256: string;
  size: number;
}

export interface UpdateVersion {
  version: string;
  date: string;
  notes: string[];
  files: { setup?: UpdateFile; portable?: UpdateFile };
}

export interface UpdateState {
  status: 'idle' | 'disabled' | 'checking' | 'up-to-date' | 'available' | 'downloading' | 'ready' | 'error';
  current: string;
  latest?: string;
  progress?: number;
  error?: string;
  history: UpdateVersion[];
  portable: boolean;
}

export interface AppInfo {
  version: string;
  portable: boolean;
  platform: string;
  userData: string;
  defaultGameDir: string;
  authConfigured: boolean;
  newsConfigured: boolean;
  chatConfigured: boolean;
  updatesConfigured: boolean;
  totalMemoryMb: number;
}

export interface LogLine {
  level: 'info' | 'warn' | 'error' | 'game';
  text: string;
  time: number;
}

export interface ChatUser {
  uuid: string;
  name: string;
}

export interface ChatMessage {
  id: string;
  from: ChatUser;
  /** null = общий чат */
  to: ChatUser | null;
  text: string;
  time: number;
  /** Локальное служебное сообщение (ответ на команду и т.п.) */
  system?: boolean;
}

export interface ChatConversation {
  peer: ChatUser;
  messages: ChatMessage[];
  unread: number;
  /** История с сервера уже загружена */
  loaded: boolean;
  lastTime: number;
}

export interface ChatState {
  /** disabled — адрес чата не настроен; no-account — нужен вход в аккаунт */
  status: 'disabled' | 'no-account' | 'connecting' | 'online' | 'offline' | 'banned';
  error?: string;
  me: (ChatUser & { admin: boolean }) | null;
  online: ChatUser[];
  global: ChatMessage[];
  unreadGlobal: number;
  conversations: ChatConversation[];
  /** 0 — можно писать; null — бессрочный запрет; число — запрет до этого времени (мс) */
  mutedUntil: number | null;
  /** Через сколько мс будет следующая попытка подключения */
  retryInMs?: number;
}

/** The API exposed on window.echo by the preload script. */
export interface EchoApi {
  app: {
    info(): Promise<AppInfo>;
    minimize(): void;
    maximize(): void;
    close(): void;
    openExternal(url: string): Promise<boolean>;
    openFolder(kind: 'game' | 'instance' | 'logs' | 'userData', instanceId?: string): Promise<void>;
    chooseFolder(): Promise<string | null>;
    chooseJava(): Promise<string | null>;
  };
  settings: {
    get(): Promise<Settings>;
    set(patch: Partial<Settings>): Promise<Settings>;
  };
  accounts: {
    list(): Promise<PublicAccount[]>;
    login(): Promise<PublicAccount>;
    logout(id: string): Promise<void>;
    setActive(id: string): Promise<void>;
  };
  instances: {
    list(): Promise<InstanceDefinition[]>;
  };
  launcher: {
    play(instanceId: string): Promise<void>;
    repair(instanceId: string): Promise<void>;
    cancel(): Promise<void>;
    kill(): Promise<void>;
    state(): Promise<GameState>;
    logs(): Promise<LogLine[]>;
  };
  mods: { report(instanceId: string): Promise<ModsReport> };
  news: { list(): Promise<NewsItem[]> };
  server: { status(instanceId: string): Promise<ServerStatus> };
  java: { detect(): Promise<JavaInstall[]> };
  chat: {
    state(): Promise<ChatState>;
    send(to: string | null, text: string): Promise<void>;
    /** Что сейчас открыто в чате: null — общий чат, uuid — личная переписка, false — вкладка чата закрыта */
    open(peer: string | null | false): Promise<void>;
    reconnect(): Promise<void>;
  };
  updater: {
    state(): Promise<UpdateState>;
    check(): Promise<UpdateState>;
    download(): Promise<UpdateState>;
    install(): Promise<void>;
  };
  on(channel: 'launch:progress', cb: (p: LaunchProgress) => void): () => void;
  on(channel: 'launch:log', cb: (l: LogLine) => void): () => void;
  on(channel: 'game:state', cb: (s: GameState) => void): () => void;
  on(channel: 'updater:state', cb: (s: UpdateState) => void): () => void;
  on(channel: 'accounts:changed', cb: (a: PublicAccount[]) => void): () => void;
  on(channel: 'chat:state', cb: (s: ChatState) => void): () => void;
}
