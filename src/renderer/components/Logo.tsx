/** The «Эхо Пустоты» emblem: a void ring with echo waves, plus the wordmark. */
export function Emblem({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="eg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4b5fd" />
          <stop offset="0.5" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#2dd4bf" />
        </linearGradient>
        <radialGradient id="ec" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.7" stopColor="#0a0a12" />
          <stop offset="1" stopColor="#1e1036" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="none" stroke="url(#eg)" strokeWidth="1.2" opacity="0.35" />
      <circle cx="32" cy="32" r="23.5" fill="none" stroke="url(#eg)" strokeWidth="1.6" opacity="0.6" strokeDasharray="3 4" />
      <circle cx="32" cy="32" r="17" fill="url(#ec)" stroke="url(#eg)" strokeWidth="2.6" />
      <path d="M32 21 L41 32 L32 43 L23 32 Z" fill="none" stroke="url(#eg)" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="3" fill="#e9d5ff" />
    </svg>
  );
}

export function Wordmark({ large = false }: { large?: boolean }) {
  return (
    <div className="leading-none">
      <div className={large ? 'font-display text-6xl font-bold tracking-tight text-gradient drop-shadow-[0_0_30px_rgba(139,92,246,0.45)]' : 'font-display text-[15px] font-semibold tracking-wide text-white'}>
        ЭХО ПУСТОТЫ
      </div>
      <div className={large ? 'mt-3 font-display text-sm font-light uppercase tracking-[0.6em] text-teal-200/70' : 'mt-1 text-[10px] uppercase tracking-[0.3em] text-zinc-500'}>Echo of the Void</div>
    </div>
  );
}
