import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function cx(...c: Array<string | false | null | undefined>): string {
  return c.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'ghost' | 'danger' | 'teal';
export function Button({ variant = 'ghost', className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.9)] hover:brightness-110',
    teal: 'bg-gradient-to-r from-teal-500 to-cyan-500 text-void-950 shadow-[0_0_24px_-6px_rgba(45,212,191,0.9)] hover:brightness-110',
    ghost: 'bg-white/[0.04] text-zinc-200 border border-white/10 hover:bg-white/[0.08] hover:border-violet-400/40',
    danger: 'bg-rose-500/10 text-rose-300 border border-rose-400/20 hover:bg-rose-500/20'
  };
  return (
    <button
      {...rest}
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40', styles[variant], className)}
    >
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('glass rounded-2xl', className)}>{children}</div>;
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-6 py-2.5">
      <span>
        <span className="block text-sm text-zinc-200">{label}</span>
        {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300', checked ? 'border-violet-400/50 bg-violet-500/70 glow-violet' : 'border-white/10 bg-white/[0.06]')}
      >
        <span className={cx('absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-all duration-300', checked ? 'left-[22px]' : 'left-0.5 bg-zinc-400')} />
      </button>
    </label>
  );
}

export function Badge({ tone = 'violet', children }: { tone?: 'violet' | 'teal' | 'rose' | 'zinc' | 'amber'; children: ReactNode }) {
  const tones = {
    violet: 'bg-violet-500/15 text-violet-200 border-violet-400/25',
    teal: 'bg-teal-500/15 text-teal-200 border-teal-400/25',
    rose: 'bg-rose-500/15 text-rose-200 border-rose-400/25',
    amber: 'bg-amber-500/15 text-amber-200 border-amber-400/25',
    zinc: 'bg-white/5 text-zinc-300 border-white/10'
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide', tones[tone])}>{children}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-violet-300', className)} />;
}
