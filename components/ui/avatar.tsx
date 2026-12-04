import { cn } from "@/lib/utils";

/** Аватар: загруженное изображение или монограмма на градиенте. */
export function Avatar({ src, name, size = 40, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className={cn("shrink-0 rounded-full object-cover ring-1 ring-line-strong", className)} style={{ width: size, height: size }} />;
  }
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-rift-500 to-frost-500 font-display font-semibold text-white ring-1 ring-white/20", className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}
