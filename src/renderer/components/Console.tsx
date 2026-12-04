import { useEffect, useRef, useState } from 'react';
import { Copy, X } from 'lucide-react';
import type { LogLine } from '../../shared/types';
import { api, useStore } from '../services/store';
import { cx } from './ui';

export function Console({ onClose }: { onClose: () => void }) {
  const { t } = useStore();
  const [lines, setLines] = useState<LogLine[]>([]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void api().launcher.logs().then(setLines);
    return api().on('launch:log', (l) => setLines((prev) => [...prev.slice(-999), l]));
  }, []);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [lines]);
  return (
    <div className="glass absolute inset-x-6 bottom-6 z-40 flex h-[46%] flex-col rounded-2xl animate-fade-up">
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
        <span className="font-display text-sm text-white">{t('common.console')}</span>
        <div className="flex gap-1">
          <button className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" title={t('common.copy')} onClick={() => navigator.clipboard.writeText(lines.map((l) => l.text).join('\n'))}><Copy size={15} /></button>
          <button className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" onClick={onClose}><X size={16} /></button>
        </div>
      </div>
      <div ref={box} className="scroll-thin flex-1 select-text overflow-auto px-4 py-2 font-mono text-[11.5px] leading-5">
        {lines.map((l, i) => (
          <div key={i} className={cx('whitespace-pre-wrap break-all', l.level === 'error' ? 'text-rose-300' : l.level === 'warn' ? 'text-amber-200' : l.level === 'game' ? 'text-zinc-400' : 'text-teal-200/90')}>
            <span className="mr-2 text-zinc-600">{new Date(l.time).toLocaleTimeString()}</span>
            {l.text}
          </div>
        ))}
      </div>
    </div>
  );
}
