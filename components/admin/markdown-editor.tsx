"use client";

import { useState } from "react";
import { Textarea, Label } from "@/components/ui/form";
import { Markdown } from "@/components/ui/markdown";
import { cn } from "@/lib/utils";

export function MarkdownEditor({ name, label, defaultValue, rows = 16, errors, hint }: { name: string; label: string; defaultValue?: string; rows?: number; errors?: string[]; hint?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label htmlFor={name} className="mb-0">{label}</Label>
        <div className="flex rounded-lg border border-line p-0.5 text-xs">
          {(["edit", "preview"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-md px-3 py-1", tab === t ? "bg-white/10 text-ink" : "text-ink-muted")}>
              {t === "edit" ? "Редактор" : "Предпросмотр"}
            </button>
          ))}
        </div>
      </div>
      <Textarea id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} rows={rows} className={cn("font-mono text-sm", tab !== "edit" && "hidden")} />
      {tab === "preview" && <div className="min-h-40 rounded-xl border border-line bg-void-900/60 p-5">{value ? <Markdown>{value}</Markdown> : <p className="text-sm text-ink-faint">Пусто</p>}</div>}
      {errors?.[0] ? <p className="mt-1.5 text-sm text-danger">{errors[0]}</p> : <p className="mt-1.5 text-xs text-ink-faint">{hint ?? "Поддерживается Markdown: **жирный**, *курсив*, ## заголовки, списки, > цитаты, таблицы. HTML не поддерживается."}</p>}
    </div>
  );
}
