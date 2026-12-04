import { useEffect, useState } from 'react';
import { RefreshCw, Users, Wifi } from 'lucide-react';
import type { ServerStatus } from '../../shared/types';
import { api, useStore } from '../services/store';
import { Card, cx } from './ui';

export function ServerStatusCard() {
  const { t, activeInstance } = useStore();
  const [s, setS] = useState<ServerStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    if (!activeInstance) return;
    setLoading(true);
    try {
      setS(await api().server.status(activeInstance.id));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeInstance?.id]);
  const label = !s ? t('server.checking') : !s.configured ? t('server.notConfigured') : s.online ? t('server.online') : t('server.offline');
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">{t('server.status')}</span>
        <button onClick={load} className="text-zinc-500 hover:text-violet-300"><RefreshCw size={14} className={cx(loading && 'animate-spin')} /></button>
      </div>
      <div className="mt-3 flex items-center gap-3">
        {s?.favicon ? <img src={s.favicon} className="pixelated h-11 w-11 rounded-lg" alt="" /> : <div className="grid h-11 w-11 place-items-center rounded-lg bg-white/5"><Wifi size={18} className="text-zinc-500" /></div>}
        <div className="min-w-0">
          <div className="flex items-center gap-2 whitespace-nowrap font-display text-base text-white">
            <span className={cx('h-2.5 w-2.5 rounded-full', s?.online ? 'bg-teal-400 shadow-[0_0_10px_#2dd4bf]' : s && s.configured ? 'bg-rose-400' : 'bg-zinc-500')} />
            {label}
          </div>
          {s?.configured && <div className="truncate text-xs text-zinc-500">{`${s.host}${s.port !== 25565 ? ':' + s.port : ''}`}</div>}
          {s && !s.online && s.configured && s.error && <div className="truncate text-[11px] text-rose-300/70">{s.error}</div>}
        </div>
      </div>
      {s?.online && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/[0.03] p-3">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-500"><Users size={12} /> {t('server.players')}</div>
            <div className="mt-1 font-display text-xl text-white">{s.playersOnline ?? '?'}<span className="text-sm text-zinc-500"> / {s.playersMax ?? '?'}</span></div>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">{t('server.ping')}</div>
            <div className="mt-1 font-display text-xl text-white">{s.latencyMs}<span className="text-sm text-zinc-500"> ms</span></div>
          </div>
          {s.motd && <div className="col-span-2 truncate text-xs text-zinc-400">{s.motd}</div>}
        </div>
      )}
    </Card>
  );
}
