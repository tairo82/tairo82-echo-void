import { useEffect, useRef } from 'react';

/** Draws the face (+ hat layer) from the player's official skin texture (textures.minecraft.net). */
export function Avatar({ skinUrl, size = 40, name }: { skinUrl: string | null; size?: number; name?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 8, 8);
    if (!skinUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, 8, 8);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
    };
    img.src = skinUrl;
  }, [skinUrl]);
  return (
    <div className="relative shrink-0 overflow-hidden rounded-xl border border-violet-400/30 bg-gradient-to-br from-violet-700/40 to-teal-600/30" style={{ width: size, height: size }}>
      {!skinUrl && <span className="absolute inset-0 grid place-items-center font-display text-sm font-semibold text-violet-100">{(name ?? '?').slice(0, 1).toUpperCase()}</span>}
      <canvas ref={ref} width={8} height={8} className="pixelated absolute inset-0 h-full w-full" />
    </div>
  );
}
