import { formatBytes, useStore } from '../services/store';
import type { I18nKey } from '../i18n';

/** Compact progress indicator for repair/install operations started outside the home page. */
export function ProgressLine() {
  const { progress: p, t } = useStore();
  if (!p || p.stage === 'idle' || p.stage === 'error' || p.stage === 'running') return null;
  const pct = p.progress >= 0 ? Math.round(p.progress * 100) : null;
  return (
    <div className="mt-4">
      <div className="mb-1 flex justify-between text-xs text-zinc-400">
        <span>{t(`stage.${p.stage}` as I18nKey)}{p.total ? ` · ${p.done}/${p.total}` : ''}</span>
        <span>{p.bytesTotal ? `${formatBytes(p.bytesDone)} / ${formatBytes(p.bytesTotal)}` : ''}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/5">
        <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-teal-400 transition-[width]" style={{ width: `${pct ?? 30}%` }} />
      </div>
    </div>
  );
}
