import type { ReactNode } from "react";
import { VoidBackdrop } from "@/components/effects/void-backdrop";

export function AuthCard({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-[100svh] items-center justify-center px-4 pt-24 pb-16">
      <div className="absolute inset-0 -z-10">
        <VoidBackdrop intensity={0.8} />
      </div>
      <div className="w-full max-w-md">
        <div className="panel p-7 shadow-2xl sm:p-9">
          <h1 className="font-display text-2xl text-ink">{title}</h1>
          {description && <p className="mt-2 text-sm text-ink-muted">{description}</p>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-ink-muted">{footer}</div>}
      </div>
    </div>
  );
}
