import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className,
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  action?: ReactNode;
  className?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className={cn("mb-10 flex flex-col gap-4 sm:mb-14", align === "center" ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className={cn(align === "center" && "flex flex-col items-center")}>
        {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
        <Tag className={cn("font-display font-semibold text-ink", Tag === "h1" ? "text-3xl sm:text-5xl" : "text-2xl sm:text-4xl")}>{title}</Tag>
        {description && <p className={cn("mt-4 max-w-2xl text-base text-ink-muted sm:text-lg", align === "center" && "mx-auto")}>{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden border-b border-line pt-32 pb-14 sm:pt-40 sm:pb-20">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-rift-600/20 blur-[120px]" aria-hidden />
      <div className="container-void relative">
        {eyebrow && <p className="eyebrow mb-5">{eyebrow}</p>}
        <h1 className="text-glow font-display text-4xl font-semibold sm:text-6xl">{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-lg text-ink-muted">{description}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </header>
  );
}
