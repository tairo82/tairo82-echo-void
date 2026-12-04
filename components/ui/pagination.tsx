import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({ page, pages, buildHref }: { page: number; pages: number; buildHref: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const item = "grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm transition";
  return (
    <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Страницы">
      {page > 1 ? (
        <Link href={buildHref(page - 1)} className={cn(item, "border-line-strong text-ink-muted hover:text-ink")} aria-label="Предыдущая страница">
          <ChevronLeft className="size-4" />
        </Link>
      ) : null}
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - nums[i - 1]! > 1 && <span className="text-ink-faint">…</span>}
          <Link
            href={buildHref(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(item, n === page ? "border-rift-400 bg-rift-500/15 text-rift-300" : "border-line-strong text-ink-muted hover:text-ink")}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages ? (
        <Link href={buildHref(page + 1)} className={cn(item, "border-line-strong text-ink-muted hover:text-ink")} aria-label="Следующая страница">
          <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
