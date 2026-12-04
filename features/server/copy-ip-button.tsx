"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyIpButton({ address, compact, className }: { address: string; compact?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      // Фолбэк для старых браузеров / небезопасного контекста
      const ta = document.createElement("textarea");
      ta.value = address;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "group inline-flex items-center gap-3 rounded-xl border border-line-strong bg-void-900/70 text-left backdrop-blur transition hover:border-rift-400/60 hover:shadow-glow",
        compact ? "px-3.5 py-2" : "px-5 py-3",
        className,
      )}
      aria-label={`Скопировать адрес сервера ${address}`}
    >
      <span className="flex flex-col">
        {!compact && <span className="text-[10px] tracking-[0.25em] text-ink-faint uppercase">IP сервера</span>}
        <span className={cn("font-mono font-semibold text-ink", compact ? "text-sm" : "text-base")}>{address}</span>
      </span>
      <span className={cn("grid size-8 place-items-center rounded-lg transition", copied ? "bg-success/15 text-success" : "bg-white/5 text-ink-muted group-hover:text-rift-300")}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Скопировано" : ""}
      </span>
    </button>
  );
}
