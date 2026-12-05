"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type PickedPlayer = { handle: string; displayName: string; avatarUrl: string | null };
type Found = PickedPlayer & { allowMessages: boolean };

/**
 * Поиск и выбор игроков. Выбранные отдаются наружу через onChange
 * и (если задан name) скрытыми полями формы.
 */
export function PlayerPicker({
  value,
  onChange,
  exclude = [],
  max,
  name,
  autoFocus,
}: {
  value: PickedPlayer[];
  onChange: (v: PickedPlayer[]) => void;
  exclude?: string[];
  max: number;
  name?: string;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setFound([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/players/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal, cache: "no-store" });
        if (res.ok) setFound(((await res.json()) as { players: Found[] }).players);
      } catch {
        /* отменено или нет сети */
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const taken = new Set([...exclude, ...value.map((v) => v.handle)]);
  const options = found.filter((f) => !taken.has(f.handle));
  const full = value.length >= max;

  const add = (p: Found) => {
    if (!p.allowMessages || full) return;
    onChange([...value, { handle: p.handle, displayName: p.displayName, avatarUrl: p.avatarUrl }]);
    setQ("");
    setFound([]);
  };

  return (
    <div ref={boxRef} className="space-y-3">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((p) => (
            <li key={p.handle} className="flex items-center gap-2 rounded-full border border-line-strong bg-white/[0.04] py-1 pr-1.5 pl-1 text-sm text-ink">
              <Avatar src={p.avatarUrl} name={p.displayName} size={24} />
              {p.displayName}
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v.handle !== p.handle))}
                className="grid size-6 place-items-center rounded-full text-ink-muted hover:bg-white/10 hover:text-ink"
                aria-label={`Убрать ${p.displayName}`}
              >
                <X className="size-3.5" />
              </button>
              {name && <input type="hidden" name={name} value={p.handle} />}
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={full ? `Максимум ${max}` : "Ник или имя игрока"}
          disabled={full}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-label="Найти игрока"
          className="h-11 w-full rounded-xl border border-line-strong bg-void-900/70 pr-4 pl-10 text-base text-ink placeholder:text-ink-faint focus:border-rift-400/60 focus:ring-2 focus:ring-rift-500/20 focus:outline-none disabled:opacity-50 sm:text-sm"
        />
        {open && q.trim().length >= 2 && (
          <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-line-strong bg-void-900 p-1 shadow-2xl">
            {loading && !options.length ? (
              <li className="px-3 py-2.5 text-sm text-ink-muted">Поиск…</li>
            ) : options.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-ink-muted">Никого не нашли</li>
            ) : (
              options.map((p) => (
                <li key={p.handle} role="option" aria-selected={false} aria-disabled={!p.allowMessages}>
                  <button
                    type="button"
                    onClick={() => add(p)}
                    disabled={!p.allowMessages}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", p.allowMessages ? "hover:bg-white/5" : "cursor-not-allowed opacity-50")}
                  >
                    <Avatar src={p.avatarUrl} name={p.displayName} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{p.displayName}</span>
                      <span className="block truncate text-xs text-ink-muted">@{p.handle}{!p.allowMessages && " · закрыл личные сообщения"}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
