import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";

export function AdminHeader({ title, description, action, back }: { title: string; description?: ReactNode; action?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {back && (
          <Link href={back.href} className="mb-3 inline-block text-sm text-ink-muted hover:text-ink">
            ← {back.label}
          </Link>
        )}
        <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 text-sm text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function NewButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClasses("primary", "md")}>
      {children}
    </Link>
  );
}

export function AdminSection({ title, children, className, action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("panel p-5 sm:p-7", className)}>
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-4">
          {title && <h2 className="font-display text-base text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Адаптивная таблица: на мобильных — горизонтальная прокрутка. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-line text-xs tracking-wider text-ink-faint uppercase">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle text-ink-muted", className)}>{children}</td>;
}

export function PublishedPill({ published }: { published: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs", published ? "bg-success/10 text-success" : "bg-white/5 text-ink-faint")}>
      <span className={cn("size-1.5 rounded-full", published ? "bg-success" : "bg-ink-faint")} />
      {published ? "Опубликовано" : "Черновик"}
    </span>
  );
}

export function FilterLinks({ items, current }: { items: { href: string; label: string; key: string }[]; current: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {items.map((i) => (
        <Link key={i.key} href={i.href} className={cn("rounded-full border px-3 py-1.5 text-xs", current === i.key ? "border-rift-400 bg-rift-500/15 text-rift-300" : "border-line-strong text-ink-muted hover:text-ink")}>
          {i.label}
        </Link>
      ))}
    </div>
  );
}
