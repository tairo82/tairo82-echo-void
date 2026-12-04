import { Minus, Square, X } from 'lucide-react';
import { api } from '../services/store';

export function TitleBar() {
  const btn = 'no-drag grid h-9 w-11 place-items-center text-zinc-400 transition-colors hover:bg-white/10 hover:text-white';
  return (
    <div className="drag relative z-30 flex h-9 shrink-0 items-center justify-end">
      <button className={btn} onClick={() => api().app.minimize()} aria-label="minimize"><Minus size={15} /></button>
      <button className={btn} onClick={() => api().app.maximize()} aria-label="maximize"><Square size={12} /></button>
      <button className={`${btn} hover:!bg-rose-600`} onClick={() => api().app.close()} aria-label="close"><X size={16} /></button>
    </div>
  );
}
