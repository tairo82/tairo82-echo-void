// Electron main process: window, tray, secure IPC and orchestration of all services.
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, Notification, shell, Tray, session, type IpcMainInvokeEvent } from 'electron';
import { existsSync, readFileSync, promises as fsp } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import type { ChildProcess } from 'node:child_process';
import type { AppInfo, GameState, InstanceDefinition, LaunchProgress, LogLine, Settings } from '../shared/types';
import { HttpError, request, setFetch } from './services/http';
import { ChatClient, validateChatUrl, type ChatSession } from './services/chat';
import { isSafeExternalUrl, setTrustedHosts, addTrustedHostFromUrl } from './services/security';
import { SettingsStore, defaultSettings } from './services/settings';
import { loadInstances, loadNews } from './services/content';
import { pingServer } from './services/serverStatus';
import { AccountManager } from './auth/accounts';
import { LaunchEngine } from './launcher/engine';
import { detectJava } from './launcher/java';
import { modsReport } from './launcher/mods';
import { Updater } from './updater/updater';
import { GameLogParser } from './launcher/gameLog';

// ---------- Paths & portable mode ----------
const portableExe = process.env.PORTABLE_EXECUTABLE_FILE;
const isPortable = !!portableExe;
if (isPortable) {
  // Portable build keeps all data next to the .exe so it can live on a USB stick.
  app.setPath('userData', join(process.env.PORTABLE_EXECUTABLE_DIR ?? app.getPath('temp'), 'EchoOfTheVoid-Data'));
}
// Used by the automated UI tests to run against an isolated profile.
if (!isPortable && process.env.ECHO_USER_DATA_DIR) app.setPath('userData', process.env.ECHO_USER_DATA_DIR);
const DEV_URL = process.env.ECHO_DEV_URL;
const resourcesDir = app.isPackaged ? join(process.resourcesPath, 'config') : join(__dirname, '..', '..', 'config');

function readConfig<T>(name: string): T {
  return JSON.parse(readFileSync(join(resourcesDir, name), 'utf8')) as T;
}

interface LauncherConfig {
  microsoft: { clientId: string; redirectUri: string };
  news: { url: string };
  instances: { remoteUrl: string };
  updates: { manifestUrl: string };
  chat?: { url: string };
  trustedHosts: string[];
}

const config = readConfig<LauncherConfig>('launcher.config.json');
const bundledInstances = readConfig<unknown>('instances.json');
const bundledNews = readConfig<unknown>('news.json');
setTrustedHosts(config.trustedHosts ?? []);
for (const u of [config.news.url, config.instances.remoteUrl, config.updates.manifestUrl]) if (u) addTrustedHostFromUrl(u);

// Адрес чата. ECHO_CHAT_URL / ECHO_TEST_CHAT_NAME — только для автотестов несобранной версии.
const devBuild = !app.isPackaged;
const chatUrl = (devBuild && process.env.ECHO_CHAT_URL) || config.chat?.url || '';
const testChatName = devBuild ? process.env.ECHO_TEST_CHAT_NAME : undefined;

// Single instance
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let settings: SettingsStore;
let accounts: AccountManager;
let updater: Updater;
let chat: ChatClient;
let instances: InstanceDefinition[] = [];
let game: { proc: ChildProcess; instanceId: string } | null = null;
let launchAbort: AbortController | null = null;
const logs: LogLine[] = [];
let logFile = '';

const defaultGameDir = () => (isPortable ? join(app.getPath('userData'), 'game') : join(app.getPath('appData'), '.echoofthevoid'));

function send(channel: string, payload: unknown) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function log(level: LogLine['level'], text: string) {
  const line: LogLine = { level, text: text.slice(0, 4000), time: Date.now() };
  logs.push(line);
  if (logs.length > 2000) logs.splice(0, logs.length - 2000);
  send('launch:log', line);
  if (logFile) void fsp.appendFile(logFile, `[${new Date(line.time).toISOString()}] [${level}] ${line.text}\n`).catch(() => undefined);
}

function gameState(): GameState {
  return game ? { running: true, pid: game.proc.pid, instanceId: game.instanceId } : { running: false };
}

// ---------- Window ----------
function iconPath(): string {
  const p = app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(__dirname, '..', '..', 'build', 'icon.png');
  return existsSync(p) ? p : '';
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 780,
    minWidth: 1040,
    minHeight: 660,
    frame: false,
    show: false,
    backgroundColor: '#07070d',
    title: 'Эхо Пустоты',
    icon: iconPath() || undefined,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      devTools: !app.isPackaged
    }
  });
  win.once('ready-to-show', () => win?.show());
  // No navigation away from the app, no new windows: links go to the system browser.
  win.webContents.on('will-navigate', (e, url) => {
    e.preventDefault();
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.on('close', (e) => {
    if (!quitting && settings.get().minimizeToTray && tray) {
      e.preventDefault();
      win?.hide();
    }
  });
  if (DEV_URL) void win.loadURL(DEV_URL);
  else void win.loadFile(join(__dirname, '..', 'renderer', 'index.html'));
}

function createTray() {
  const icon = iconPath();
  if (!icon) return;
  tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }));
  tray.setToolTip('Эхо Пустоты');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Открыть лаунчер', click: () => (win?.show(), win?.focus()) },
      { type: 'separator' },
      { label: 'Выход', click: () => ((quitting = true), app.quit()) }
    ])
  );
  tray.on('click', () => (win?.isVisible() ? win.focus() : win?.show()));
}

function applyLoginItem(s: Settings) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return;
  app.setLoginItemSettings({ openAtLogin: s.launchOnStartup, path: portableExe ?? process.execPath, args: ['--hidden'] });
}

// ---------- IPC (validated) ----------
function trustedSender(e: IpcMainInvokeEvent): boolean {
  const url = e.senderFrame?.url ?? '';
  return (DEV_URL ? url.startsWith(DEV_URL) : url.startsWith('file://')) && e.sender === win?.webContents;
}

function handle(channel: string, fn: (...args: unknown[]) => unknown) {
  ipcMain.handle(channel, async (e, ...args) => {
    if (!trustedSender(e)) throw new Error('IPC: недоверенный источник');
    return fn(...args);
  });
}

function findInstance(id: unknown): InstanceDefinition {
  const inst = instances.find((i) => i.id === id);
  if (!inst) throw new Error('Инстанс не найден');
  return inst;
}

function makeEngine(onProgress: (p: LaunchProgress) => void) {
  const s = settings.get();
  return new LaunchEngine(
    { gameDir: s.gameDir, javaPath: s.javaPath, minRamMb: s.minRamMb, maxRamMb: s.maxRamMb, jvmArgs: s.jvmArgs, resolutionWidth: s.resolutionWidth, resolutionHeight: s.resolutionHeight, fullscreen: s.fullscreen, autoConnect: s.autoConnect },
    { progress: onProgress, log: (l, t) => log(l, t) }
  );
}

async function runLaunch(instanceId: unknown, mode: 'quick' | 'full', start: boolean) {
  if (game) throw new Error('Игра уже запущена');
  if (launchAbort) throw new Error('Подготовка уже выполняется');
  const inst = findInstance(instanceId);
  const s = settings.get();
  let auth: Awaited<ReturnType<AccountManager['sessionFor']>> | null = null;
  if (start) {
    if (!s.activeAccountId) throw new Error('Войдите в аккаунт Microsoft на вкладке «Аккаунты»');
    auth = await accounts.sessionFor(s.activeAccountId);
  }
  launchAbort = new AbortController();
  let lastSent = 0;
  const progress = (p: LaunchProgress) => {
    const now = Date.now();
    if (now - lastSent > 80 || p.progress === 1 || p.done === p.total) {
      lastSent = now;
      send('launch:progress', p);
    }
  };
  try {
    const engine = makeEngine(progress);
    const prepared = await engine.prepare(inst, mode, launchAbort.signal);
    if (!start || !auth) {
      send('launch:progress', { stage: 'idle', progress: 1, done: 0, total: 0, bytesDone: 0, bytesTotal: 0, message: 'verified' });
      log('info', 'Проверка и восстановление файлов завершены');
      return;
    }
    send('launch:progress', { stage: 'launching', progress: -1, done: 0, total: 0, bytesDone: 0, bytesTotal: 0 });
    const cmd = engine.buildCommand(prepared, inst, { ...auth, userType: 'msa' }, app.getVersion());
    log('info', `Запуск: ${cmd.java}`);
    log('info', `Аргументы: ${cmd.args.map((a) => (a === auth!.accessToken ? '<token>' : a)).join(' ')}`);
    const proc = engine.spawn(cmd, prepared.instanceDir);
    game = { proc, instanceId: inst.id };
    const parser = new GameLogParser();
    const onData = (b: Buffer) => parser.push(b.toString('utf8')).forEach((l) => log(l.level === 'info' ? 'game' : l.level, l.text));
    proc.stdout?.on('data', onData);
    proc.stderr?.on('data', onData);
    proc.on('error', (err) => {
      log('error', `Не удалось запустить Java: ${err.message}`);
      game = null;
      send('game:state', { running: false, error: err.message });
      win?.show();
    });
    proc.on('exit', (code) => {
      log(code === 0 ? 'info' : 'warn', `Игра завершена (код ${code})`);
      game = null;
      send('game:state', { running: false, exitCode: code, error: code && code !== 0 ? `Игра завершилась с кодом ${code}. Подробности — в журнале.` : undefined });
      send('launch:progress', { stage: 'idle', progress: 0, done: 0, total: 0, bytesDone: 0, bytesTotal: 0 });
      if (settings.get().hideOnLaunch) win?.show();
    });
    send('game:state', gameState());
    send('launch:progress', { stage: 'running', progress: 1, done: 0, total: 0, bytesDone: 0, bytesTotal: 0 });
    if (s.hideOnLaunch) win?.hide();
  } catch (e) {
    const msg = launchAbort?.signal.aborted ? 'Отменено пользователем' : e instanceof Error ? e.message : String(e);
    log('error', msg);
    send('launch:progress', { stage: 'error', progress: 0, done: 0, total: 0, bytesDone: 0, bytesTotal: 0, message: msg });
    throw new Error(msg);
  } finally {
    launchAbort = null;
  }
}

function registerIpc() {
  handle('app:info', (): AppInfo => ({
    version: app.getVersion(),
    portable: isPortable,
    platform: process.platform,
    userData: app.getPath('userData'),
    defaultGameDir: defaultGameDir(),
    authConfigured: accounts.configured,
    newsConfigured: !!config.news.url,
    chatConfigured: !!validateChatUrl(chatUrl),
    updatesConfigured: !!config.updates.manifestUrl,
    totalMemoryMb: Math.floor(os.totalmem() / 1024 / 1024)
  }));
  ipcMain.on('win:minimize', (e) => e.sender === win?.webContents && win?.minimize());
  ipcMain.on('win:maximize', (e) => e.sender === win?.webContents && (win?.isMaximized() ? win.unmaximize() : win?.maximize()));
  ipcMain.on('win:close', (e) => e.sender === win?.webContents && win?.close());
  handle('app:openExternal', async (url) => {
    if (!isSafeExternalUrl(url)) return false;
    await shell.openExternal(url);
    return true;
  });
  handle('app:openFolder', async (kind, instanceId) => {
    const s = settings.get();
    const map: Record<string, string> = {
      game: s.gameDir,
      userData: app.getPath('userData'),
      logs: join(app.getPath('userData'), 'logs'),
      instance: join(s.gameDir, 'instances', typeof instanceId === 'string' && /^[a-z0-9-_]+$/.test(instanceId) ? instanceId : '')
    };
    const p = map[String(kind)];
    if (!p) throw new Error('Неизвестная папка');
    await fsp.mkdir(p, { recursive: true });
    await shell.openPath(p);
  });
  handle('app:chooseFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'], title: 'Папка игры' });
    return r.canceled ? null : r.filePaths[0];
  });
  handle('app:chooseJava', async () => {
    const r = await dialog.showOpenDialog(win!, {
      properties: ['openFile'],
      title: 'Выберите java / javaw',
      filters: process.platform === 'win32' ? [{ name: 'Java', extensions: ['exe'] }] : []
    });
    return r.canceled ? null : r.filePaths[0];
  });

  handle('settings:get', () => settings.get());
  handle('settings:set', async (patch) => {
    const before = settings.get().activeAccountId;
    const s = await settings.set(patch);
    if (patch && typeof patch === 'object' && 'launchOnStartup' in patch) applyLoginItem(s);
    if (s.activeAccountId !== before) void chat.start();
    return s;
  });

  handle('accounts:list', () => accounts.list());
  handle('accounts:login', async () => {
    const acc = await accounts.login(win);
    await settings.set({ activeAccountId: acc.id });
    void chat.start();
    return acc;
  });
  handle('accounts:logout', async (id) => {
    if (typeof id !== 'string') throw new Error('id');
    await accounts.logout(id);
    if (settings.get().activeAccountId === id) {
      const rest = await accounts.list();
      await settings.set({ activeAccountId: rest[0]?.id ?? null });
      void chat.start();
    }
  });
  handle('accounts:setActive', async (id) => {
    if (typeof id !== 'string' || !accounts.has(id)) throw new Error('Аккаунт не найден');
    const changed = settings.get().activeAccountId !== id;
    await settings.set({ activeAccountId: id });
    if (changed) void chat.start();
  });

  handle('instances:list', () => instances);
  handle('launcher:play', (id) => runLaunch(id, 'quick', true));
  handle('launcher:repair', (id) => runLaunch(id, 'full', false));
  handle('launcher:cancel', () => launchAbort?.abort(new Error('Отменено пользователем')));
  handle('launcher:kill', () => game?.proc.kill());
  handle('launcher:state', () => gameState());
  handle('launcher:logs', () => logs.slice(-500));

  handle('mods:report', (id) => {
    const inst = findInstance(id);
    return modsReport(inst, join(settings.get().gameDir, 'instances', inst.id));
  });
  handle('news:list', () => loadNews(config.news.url, bundledNews));
  handle('server:status', (id) => {
    const inst = findInstance(id);
    return pingServer(inst.server.host, inst.server.port);
  });
  handle('java:detect', () => detectJava(join(settings.get().gameDir, 'runtime')));

  handle('chat:state', () => chat.getState());
  handle('chat:send', (to, text) => {
    if ((to !== null && typeof to !== 'string') || typeof text !== 'string') throw new Error('Некорректное сообщение');
    return chat.send(to, text);
  });
  handle('chat:open', (peer) => {
    if (peer !== null && peer !== false && typeof peer !== 'string') throw new Error('Некорректный игрок');
    chat.open(peer);
  });
  handle('chat:reconnect', () => chat.start());

  handle('updater:state', () => updater.getState());
  handle('updater:check', () => updater.check());
  handle('updater:download', () => updater.download());
  handle('updater:install', () => updater.install());
}

async function refreshInstances() {
  const cacheFile = join(app.getPath('userData'), 'instances.cache.json');
  let cached: unknown = null;
  try {
    cached = JSON.parse(await fsp.readFile(cacheFile, 'utf8'));
  } catch {
    /* none */
  }
  const r = await loadInstances(config.instances.remoteUrl, bundledInstances, cached);
  instances = r.list;
  if (r.remote) await fsp.writeFile(cacheFile, JSON.stringify(r.remote)).catch(() => undefined);
}

// ---------- Lifecycle ----------
app.on('second-instance', () => {
  win?.show();
  win?.focus();
});

app.on('before-quit', () => (quitting = true));
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.whenReady().then(async () => {
  app.setAppUserModelId('ru.echoofthevoid.launcher');
  setFetch((input, init) => net.fetch(input, init));
  // Deny every permission request (camera, mic, notifications...) from web content.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));

  const userData = app.getPath('userData');
  await fsp.mkdir(join(userData, 'logs'), { recursive: true });
  logFile = join(userData, 'logs', 'launcher.log');
  try {
    const st = await fsp.stat(logFile);
    if (st.size > 5 * 1024 * 1024) await fsp.rename(logFile, `${logFile}.old`);
  } catch {
    /* first run */
  }

  settings = new SettingsStore(userData, defaultSettings(defaultGameDir(), app.getLocale()));
  accounts = new AccountManager(userData, config.microsoft);
  accounts.onChange = (list) => send('accounts:changed', list);
  updater = new Updater({
    manifestUrl: config.updates.manifestUrl,
    currentVersion: app.getVersion(),
    portable: isPortable,
    portableExe,
    downloadDir: join(userData, 'updates'),
    onState: (s) => send('updater:state', s),
    quit: () => {
      quitting = true;
      app.quit();
    }
  });
  chat = new ChatClient({
    url: chatUrl,
    getSession: async (): Promise<ChatSession | null> => {
      if (testChatName) return { username: testChatName, uuid: '', accessToken: '' };
      const id = settings.get().activeAccountId;
      if (!id || !accounts.has(id)) return null;
      const s = await accounts.sessionFor(id);
      return { username: s.username, uuid: s.uuid, accessToken: s.accessToken };
    },
    joinServer: async (s, serverId) => {
      if (testChatName) return; // локальный тестовый сервер чата не проверяет аккаунт
      const res = await request('https://sessionserver.mojang.com/session/minecraft/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: s.accessToken, selectedProfile: s.uuid, serverId })
      });
      if (res.status !== 204 && res.status !== 200) throw new HttpError(`Mojang ответил ${res.status}`, res.status);
    },
    onState: (st) => send('chat:state', st),
    onIncoming: (m) => {
      if (win?.isFocused() || !Notification.isSupported()) return;
      const n = new Notification({ title: `Сообщение от ${m.from.name}`, body: m.text.slice(0, 200), silent: false, icon: iconPath() || undefined });
      n.on('click', () => {
        win?.show();
        win?.focus();
      });
      n.show();
      win?.flashFrame(true);
    },
    log: (l, t) => log(l, t)
  });

  await refreshInstances().catch((e) => log('error', `Конфигурация инстансов: ${e instanceof Error ? e.message : e}`));
  if (!instances.length) instances = (await loadInstances('', bundledInstances, null)).list;

  registerIpc();
  createWindow();
  createTray();
  if (process.argv.includes('--hidden') && tray) win?.hide();
  applyLoginItem(settings.get());
  void chat.start();
  log('info', `Эхо Пустоты Launcher ${app.getVersion()}${isPortable ? ' (portable)' : ''} — ${process.platform} ${os.release()}`);

  const s = settings.get();
  if (s.checkUpdatesOnStart && config.updates.manifestUrl) {
    const st = await updater.check();
    if (st.status === 'available' && s.autoUpdate) void updater.download();
  }
});
