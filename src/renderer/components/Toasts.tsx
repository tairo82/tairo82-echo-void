import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useStore } from '../services/store';
import { cx } from './ui';

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[380px] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={cx('glass pointer-events-auto flex gap-3 rounded-xl p-3.5 text-sm animate-fade-up', t.kind === 'error' ? 'border-rose-400/30' : t.kind === 'success' ? 'border-teal-400/30' : '')}>
          {t.kind === 'error' ? <AlertTriangle size={18} className="shrink-0 text-rose-300" /> : t.kind === 'success' ? <CheckCircle2 size={18} className="shrink-0 text-teal-300" /> : <Info size={18} className="shrink-0 text-violet-300" />}
          <span className="select-text leading-snug text-zinc-200">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
