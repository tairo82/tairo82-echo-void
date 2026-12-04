import { useState } from 'react';
import { Play, Square, X, TerminalSquare } from 'lucide-react';
import { api, errorText, formatBytes, useStore } from '../services/store';
import type { I18nKey } from '../i18n';
import { cx, Spinner } from './ui';

export function PlayPanel({ onConsole }: { onConsole: () => void }) {
  const { t, progress, game, activeAccount, activeInstance, setPage, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const preparing = busy && !game.running;
  const p = progress;
  const pct = p && p.progress >= 0 ? Math.round(p.progress * 100) : null;

  const play = async () => {
    if (!activeAccount) return setPage('accounts');
    if (!activeInstance) return;
    setBusy(true);
    try {
      await api().launcher.play(activeInstance.id);
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-[520px]">
      <div className="flex items-stretch gap-3">
        {game.running ? (
          <button onClick={() => void api().launcher.kill()} className="group relative flex h-16 flex-1 items-center justify-center gap-3 overflow-hidden rounded-2xl border border-teal-300/30 bg-teal-500/10 font-display text-lg font-semibold text-teal-100 transition hover:bg-teal-500/20">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-300 shadow-[0_0_12px_#5eead4] animate-pulse" />
            {t('home.playing')}
            <span className="ml-2 hidden items-center gap-1 text-xs font-sans text-teal-200/70 group-hover:flex"><Square size={12} /> {t('home.stop')}</span>
          </button>
        ) : (
          <button
            onClick={play}
            disabled={preparing}
            className={cx(
              'group relative flex h-16 flex-1 items-center justify-center gap-3 overflow-hidden whitespace-nowrap rounded-2xl font-display font-bold uppercase text-white transition-all duration-300',
              activeAccount && !preparing ? 'text-xl tracking-[0.25em]' : 'text-[15px] tracking-[0.08em]',
              'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-teal-500 bg-[length:200%_100%] shadow-[0_0_40px_-8px_rgba(139,92,246,0.9)] hover:bg-right hover:shadow-[0_0_60px_-6px_rgba(139,92,246,1)] active:scale-[0.99]',
              preparing && 'cursor-wait opacity-90'
            )}
          >
            <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.25)_50%,transparent_70%)] bg-[length:200%_100%] opacity-0 transition-opacity group-hover:opacity-100 group-hover:animate-shimmer" />
            {preparing ? <Spinner className="h-5 w-5" /> : <Play size={22} className="fill-white" />}
            {preparing ? t('home.preparing') : activeAccount ? t('home.play') : t('home.loginFirst')}
          </button>
        )}
        {preparing ? (
          <button onClick={() => void api().launcher.cancel()} className="glass grid w-16 place-items-center rounded-2xl text-zinc-300 hover:text-rose-300" title={t('home.cancel')}><X size={20} /></button>
        ) : (
          <button onClick={onConsole} className="glass grid w-16 place-items-center rounded-2xl text-zinc-400 hover:text-violet-200" title={t('common.console')}><TerminalSquare size={20} /></button>
        )}
      </div>
      <div className={cx('mt-3 transition-opacity duration-300', preparing && p && p.stage !== 'idle' ? 'opacity-100' : 'opacity-0')}>
        <div className="mb-1.5 flex justify-between text-xs text-zinc-400">
          <span>{p ? t(`stage.${p.stage}` as I18nKey) : ''}{p?.total ? ` · ${p.done}/${p.total}` : ''}</span>
          <span>{p?.bytesTotal ? `${formatBytes(p.bytesDone)} / ${formatBytes(p.bytesTotal)}` : ''}{pct !== null ? ` · ${pct}%` : ''}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
          {pct === null ? (
            <div className="h-full w-1/3 animate-shimmer rounded-full bg-[linear-gradient(90deg,transparent,#8b5cf6,#2dd4bf,transparent)] bg-[length:200%_100%]" />
          ) : (
            <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-teal-400 shadow-[0_0_12px_#8b5cf6] transition-[width] duration-200" style={{ width: `${pct}%` }} />
          )}
        </div>
      </div>
    </div>
  );
}
