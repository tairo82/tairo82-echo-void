/** Колпак на логотипе на время праздников. */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 28" className={className} aria-hidden>
      <path d="M4 21 C6 10 13 3 22 4 C26 4.5 28 8 27 12 L25 11 C24 9 22 9 20 11 C17 14 16 18 16 21 Z" fill="#d83a4e" />
      <path d="M4 21 C6 10 13 3 22 4 C19 6 15 12 14 21 Z" fill="#b52a3e" opacity="0.6" />
      <rect x="2" y="19" width="17" height="6" rx="3" fill="#f3f1fb" />
      <circle cx="27" cy="13.5" r="3.4" fill="#f3f1fb" />
    </svg>
  );
}
