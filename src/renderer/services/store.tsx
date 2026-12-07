import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppInfo, ChatState, EchoApi, GameState, InstanceDefinition, LaunchProgress, PublicAccount, Settings, UpdateState } from '../../shared/types';
import { translate, type I18nKey } from '../i18n';

declare global {
  interface Window {
    echo: EchoApi;
  }
}

export const api = (): EchoApi => window.echo;

export type Page = 'home' | 'instances' | 'mods' | 'news' | 'chat' | 'settings' | 'accounts';

export interface Toast {
  id: number;
  kind: 'error' | 'success' | 'info';
  text: string;
}

interface Store {
  ready: boolean;
  info: AppInfo | null;
  settings: Settings | null;
  accounts: PublicAccount[];
  instances: InstanceDefinition[];
  progress: LaunchProgress | null;
  game: GameState;
  update: UpdateState | null;
  chat: ChatState | null;
  /** Непрочитанные сообщения чата (общий + личные) */
  chatUnread: number;
  page: Page;
  toasts: Toast[];
  setPage(p: Page): void;
  t(k: I18nKey): string;
  updateSettings(p: Partial<Settings>): Promise<void>;
  reloadAccounts(): Promise<void>;
  toast(kind: Toast['kind'], text: string): void;
  activeAccount: PublicAccount | null;
  activeInstance: InstanceDefinition | null;
}

const Ctx = createContext<Store | null>(null);

export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  // Electron prefixes IPC errors with "Error invoking remote method '...': Error: "
  return m.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '');
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [accounts, setAccounts] = useState<PublicAccount[]>([]);
  const [instances, setInstances] = useState<InstanceDefinition[]>([]);
  const [progress, setProgress] = useState<LaunchProgress | null>(null);
  const [game, setGame] = useState<GameState>({ running: false });
  const [update, setUpdate] = useState<UpdateState | null>(null);
  const [chat, setChat] = useState<ChatState | null>(null);
  const [page, setPage] = useState<Page>('home');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 9000 : 4000);
  }, []);

  useEffect(() => {
    const a = api();
    void Promise.all([a.app.info(), a.settings.get(), a.accounts.list(), a.instances.list(), a.launcher.state(), a.updater.state(), a.chat.state()]).then(([i, s, acc, inst, g, u, c]) => {
      setChat(c);
      setInfo(i);
      setSettings(s);
      setAccounts(acc);
      setInstances(inst);
      setGame(g);
      setUpdate(u);
    });
    const offs = [
      a.on('launch:progress', setProgress),
      a.on('game:state', (g) => {
        setGame(g);
        if (g.error) toast('error', g.error);
      }),
      a.on('updater:state', setUpdate),
      a.on('accounts:changed', setAccounts),
      a.on('chat:state', setChat)
    ];
    return () => offs.forEach((o) => o());
  }, [toast]);

  const updateSettings = useCallback(
    async (p: Partial<Settings>) => {
      try {
        setSettings(await api().settings.set(p));
      } catch (e) {
        toast('error', errorText(e));
        setSettings(await api().settings.get());
      }
    },
    [toast]
  );

  const reloadAccounts = useCallback(async () => {
    setAccounts(await api().accounts.list());
    setSettings(await api().settings.get());
  }, []);

  const lang = settings?.language ?? 'ru';
  const t = useCallback((k: I18nKey) => translate(lang, k), [lang]);

  const value = useMemo<Store>(() => {
    const activeAccount = accounts.find((a) => a.id === settings?.activeAccountId) ?? null;
    const activeInstance = instances.find((i) => i.id === settings?.activeInstanceId) ?? instances[0] ?? null;
    const chatUnread = chat ? chat.unreadGlobal + chat.conversations.reduce((n, c) => n + c.unread, 0) : 0;
    return { ready: !!info && !!settings, info, settings, accounts, instances, progress, game, update, chat, chatUnread, page, toasts, setPage, t, updateSettings, reloadAccounts, toast, activeAccount, activeInstance };
  }, [info, settings, accounts, instances, progress, game, update, chat, page, toasts, t, updateSettings, reloadAccounts, toast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function formatDate(iso: string, lang: string): string {
  try {
    return new Date(iso).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return iso;
  }
}
