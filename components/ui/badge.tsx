import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Tone = "default" | "rift" | "frost" | "success" | "warning" | "danger" | "ember";

const tones: Record<Tone, string> = {
  default: "bg-white/[0.06] text-ink-muted border-line-strong",
  rift: "bg-rift-500/12 text-rift-300 border-rift-500/30",
  frost: "bg-frost-500/12 text-frost-300 border-frost-500/30",
  success: "bg-success/10 text-success border-success/30",
  warning: "bg-warning/10 text-warning border-warning/30",
  danger: "bg-danger/10 text-danger border-danger/30",
  ember: "bg-ember/10 text-ember border-ember/30",
};

export function Badge({ tone = "default", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide", tones[tone], className)}
      {...props}
    />
  );
}

export function SeasonStatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    ACTIVE: { tone: "success", label: "Активен" },
    UPCOMING: { tone: "frost", label: "Скоро" },
    FINISHED: { tone: "default", label: "Завершён" },
  };
  const s = map[status] ?? map.UPCOMING!;
  return (
    <Badge tone={s.tone}>
      {status === "ACTIVE" && <span className="size-1.5 animate-pulse-soft rounded-full bg-success" />}
      {s.label}
    </Badge>
  );
}
