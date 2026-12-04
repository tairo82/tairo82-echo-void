import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({ title, description, action, className, icon }: { title: string; description?: ReactNode; action?: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div className={cn("panel flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="mb-5 grid size-14 place-items-center rounded-2xl border border-rift-500/30 bg-rift-500/10 text-rift-300">
        {icon ?? <span className="size-3 animate-pulse-soft rounded-full bg-rift-400 shadow-[0_0_20px_4px_rgb(139_92_246/0.6)]" />}
      </div>
      <h3 className="font-display text-lg text-ink">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
