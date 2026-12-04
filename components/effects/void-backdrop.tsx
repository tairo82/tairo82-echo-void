/** Статичный атмосферный фон: туманности, разлом и сетка. Без JS. */
export function VoidBackdrop({ intensity = 1 }: { intensity?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden style={{ opacity: intensity }}>
      <div className="absolute -top-1/4 left-1/2 h-[70vh] w-[110vw] -translate-x-1/2 animate-drift rounded-[50%] bg-[radial-gradient(closest-side,rgb(113_64_224/0.35),transparent)] blur-2xl" />
      <div className="absolute top-1/3 -left-1/4 h-[60vh] w-[60vw] animate-drift rounded-full bg-[radial-gradient(closest-side,rgb(59_140_240/0.18),transparent)] blur-3xl [animation-delay:-8s]" />
      <div className="absolute -right-1/4 bottom-0 h-[50vh] w-[60vw] animate-drift rounded-full bg-[radial-gradient(closest-side,rgb(139_92_246/0.2),transparent)] blur-3xl [animation-delay:-14s]" />
      <div className="absolute inset-0 bg-grid opacity-40" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-void-950" />
    </div>
  );
}
