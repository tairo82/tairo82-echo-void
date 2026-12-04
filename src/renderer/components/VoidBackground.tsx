import { useEffect, useRef } from 'react';

/** Animated star dust drifting towards a central void, drawn on a canvas. */
export function VoidBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    type P = { a: number; r: number; s: number; size: number; hue: number };
    const ps: P[] = [];
    const spawn = (far = true): P => ({ a: Math.random() * Math.PI * 2, r: far ? 0.35 + Math.random() * 0.9 : Math.random(), s: 0.0004 + Math.random() * 0.0012, size: Math.random() * 1.6 + 0.3, hue: Math.random() < 0.7 ? 265 : 172 });
    for (let i = 0; i < 220; i++) ps.push(spawn(false));
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.62, cy = h * 0.42, R = Math.max(w, h) * 0.75;
      for (const p of ps) {
        if (!reduce) { p.r -= p.s; p.a += 0.0009 / Math.max(p.r, 0.08); }
        if (p.r < 0.03) Object.assign(p, spawn());
        const x = cx + Math.cos(p.a) * p.r * R, y = cy + Math.sin(p.a) * p.r * R * 0.55;
        const alpha = Math.min(1, p.r * 2) * 0.8;
        ctx.fillStyle = `hsla(${p.hue}, 90%, 78%, ${alpha})`;
        ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_62%_42%,#1a0f33_0%,#0a0a12_45%,#05050a_80%)]" />
      <div className="absolute left-[52%] top-[20%] h-[420px] w-[420px] rounded-full bg-violet-600/25 animate-pulse-glow" />
      <div className="absolute left-[66%] top-[36%] h-[260px] w-[260px] rounded-full bg-teal-500/15 animate-pulse-glow [animation-delay:1.6s]" />
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
      <div className="absolute left-[62%] top-[42%] h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black shadow-[0_0_80px_30px_rgba(0,0,0,0.9),0_0_140px_60px_rgba(139,92,246,0.25)]" />
      <div className="absolute left-[62%] top-[42%] h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-400/20 animate-spin-slow [border-style:dashed]" />
      <div className="absolute inset-0 bg-gradient-to-r from-void-950 via-void-950/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-void-950 to-transparent" />
    </div>
  );
}
