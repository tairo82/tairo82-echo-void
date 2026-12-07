// Preload: exposes a minimal, typed API to the renderer through contextBridge.
// The renderer never gets access to ipcRenderer or Node.js.
import { contextBridge, ipcRenderer } from 'electron';
import type { EchoApi } from '../shared/types';

const EVENTS = new Set(['launch:progress', 'launch:log', 'game:state', 'updater:state', 'accounts:changed', 'chat:state']);
const invoke = (ch: string, ...args: unknown[]) => ipcRenderer.invoke(ch, ...args);

const api: EchoApi = {
  app: {
    info: () => invoke('app:info'),
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
    openExternal: (url) => invoke('app:openExternal', url),
    openFolder: (kind, id) => invoke('app:openFolder', kind, id),
    chooseFolder: () => invoke('app:chooseFolder'),
    chooseJava: () => invoke('app:chooseJava')
  },
  settings: { get: () => invoke('settings:get'), set: (p) => invoke('settings:set', p) },
  accounts: {
    list: () => invoke('accounts:list'),
    login: () => invoke('accounts:login'),
    logout: (id) => invoke('accounts:logout', id),
    setActive: (id) => invoke('accounts:setActive', id)
  },
  instances: { list: () => invoke('instances:list') },
  launcher: {
    play: (id) => invoke('launcher:play', id),
    repair: (id) => invoke('launcher:repair', id),
    cancel: () => invoke('launcher:cancel'),
    kill: () => invoke('launcher:kill'),
    state: () => invoke('launcher:state'),
    logs: () => invoke('launcher:logs')
  },
  mods: { report: (id) => invoke('mods:report', id) },
  news: { list: () => invoke('news:list') },
  server: { status: (id) => invoke('server:status', id) },
  java: { detect: () => invoke('java:detect') },
  chat: {
    state: () => invoke('chat:state'),
    send: (to, text) => invoke('chat:send', to, text),
    open: (peer) => invoke('chat:open', peer),
    reconnect: () => invoke('chat:reconnect')
  },
  updater: {
    state: () => invoke('updater:state'),
    check: () => invoke('updater:check'),
    download: () => invoke('updater:download'),
    install: () => invoke('updater:install')
  },
  on: ((channel: string, cb: (payload: unknown) => void) => {
    if (!EVENTS.has(channel)) throw new Error(`Unknown channel ${channel}`);
    const listener = (_e: unknown, payload: unknown) => cb(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  }) as EchoApi['on']
};

contextBridge.exposeInMainWorld('echo', api);
