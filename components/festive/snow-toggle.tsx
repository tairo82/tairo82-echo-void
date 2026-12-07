"use client";

import { Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { setSnowOff, useSnowOff } from "./snow-pref";

export function SnowToggle({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const off = useSnowOff();
  return (
    <button
      type="button"
      onClick={() => setSnowOff(!off)}
      aria-pressed={!off}
      title={off ? "Включить снег" : "Выключить снег"}
      className={cn("inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors", off ? "text-ink-faint hover:text-ink" : "text-frost-300 hover:text-ink", className)}
    >
      <Snowflake className="size-4" />
      {withLabel ? <span>{off ? "Включить снег" : "Выключить снег"}</span> : <span className="sr-only">Снег на сайте</span>}
    </button>
  );
}
