import { Home, Layers, Puzzle, Newspaper, Settings, Users, MessagesSquare } from 'lucide-react';
import type { ComponentType } from 'react';
import { useStore, type Page } from '../services/store';
import type { I18nKey } from '../i18n';
import { Emblem, Wordmark } from './Logo';
import { Avatar } from './Avatar';
import { cx } from './ui';

const items: Array<{ page: Page; icon: ComponentType<{ size?: number; className?: string }>; key: I18nKey }> = [
  { page: 'home', icon: Home, key: 'nav.home' },
  { page: 'instances', icon: Layers, key: 'nav.instances' },
  { page: 'mods', icon: Puzzle, key: 'nav.mods' },
  { page: 'news', icon: Newspaper, key: 'nav.news' },
  { page: 'chat', icon: MessagesSquare, key: 'nav.chat' },
  { page: 'settings', icon: Settings, key: 'nav.settings' },
  { page: 'accounts', icon: Users, key: 'nav.accounts' }
];

export function Sidebar() {
  const { page, setPage, t, activeAccount, info, update, chatUnread } = useStore();
  const status = !activeAccount ? t('user.signedOut') : activeAccount.status === 'error' ? t('user.needRelogin') : t('user.signedIn');
  const dot = !activeAccount ? 'bg-zinc-500' : activeAccount.status === 'error' ? 'bg-amber-400' : 'bg-teal-400 shadow-[0_0_8px_#2dd4bf]';
  return (
    <aside className="relative z-20 flex w-[248px] shrink-0 flex-col border-r border-white/5 bg-void-900/70 backdrop-blur-xl">
      <div className="drag flex items-center gap-3 px-5 pb-6 pt-5">
        <Emblem size={42} className="animate-float" />
        <Wordmark />
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-3">
        {items.map(({ page: p, icon: Icon, key }) => {
          const active = p === page;
          return (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={cx(
                'group relative flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-all duration-200',
                active ? 'bg-gradient-to-r from-violet-500/20 to-transparent text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              )}
            >
              {active && <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-400 to-teal-300 shadow-[0_0_12px_#8b5cf6]" />}
              <Icon size={18} className={cx('transition-colors', active ? 'text-violet-300' : 'text-zinc-500 group-hover:text-violet-300')} />
              {t(key)}
              {p === 'chat' && chatUnread > 0 && (
                <span data-testid="chat-unread" className="ml-auto min-w-5 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-1.5 text-center text-[11px] font-bold leading-5 text-white shadow-[0_0_10px_#8b5cf6]">{chatUnread > 99 ? '99+' : chatUnread}</span>
              )}
              {p === 'settings' && (update?.status === 'available' || update?.status === 'ready') && <span className="ml-auto h-2 w-2 rounded-full bg-teal-400 shadow-[0_0_8px_#2dd4bf]" />}
            </button>
          );
        })}
      </nav>
      <div className="m-3 rounded-2xl border border-white/5 bg-white/[0.03] p-3">
        <button onClick={() => setPage('accounts')} className="flex w-full items-center gap-3 text-left">
          <Avatar skinUrl={activeAccount?.skinUrl ?? null} name={activeAccount?.username} size={40} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{activeAccount?.username ?? t('user.guest')}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className={cx('h-1.5 w-1.5 rounded-full', dot)} />
              {status}
            </div>
          </div>
        </button>
        <div className="mt-3 flex justify-between border-t border-white/5 pt-2 text-[10px] uppercase tracking-wider text-zinc-600">
          <span>Launcher</span>
          <span>v{info?.version}{info?.portable ? ' · portable' : ''}</span>
        </div>
      </div>
    </aside>
  );
}
