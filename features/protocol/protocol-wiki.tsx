"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { PROTOCOL_FOOTNOTE, PROTOCOL_HTML, PROTOCOL_NAV } from "./content";

const low = (s: string) => s.toLowerCase().replaceAll("ё", "е");

/**
 * Разделы вики с поиском по всей странице и копированием команд.
 * Разметка — статичный текст из content.ts, без скриптов.
 */
export function ProtocolWiki() {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState("");

  // Подписи колонок для таблиц на телефоне и копирование команд
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    for (const c of root.querySelectorAll<HTMLTableCellElement>(".stack td")) {
      const head = c.closest("table")?.rows[0]?.cells[c.cellIndex];
      if (head) c.dataset.l = head.textContent ?? "";
    }
    const onClick = async (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".copy");
      if (!b?.dataset.c) return;
      try {
        await navigator.clipboard.writeText(b.dataset.c);
        b.textContent = "Готово";
      } catch {
        b.textContent = "Не вышло";
      }
      setTimeout(() => (b.textContent = "Копировать"), 1500);
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);

  const apply = useCallback((value: string) => {
    const root = ref.current;
    if (!root) return;
    const words = low(value).split(/\s+/).filter(Boolean);
    const hit = (s: string) => words.every((w) => low(s).includes(w));
    let n = 0;
    for (const s of root.querySelectorAll<HTMLElement>("section")) {
      const whole = !words.length || hit(s.querySelector("h2")?.textContent ?? "");
      let k = 0;
      for (const e of s.querySelectorAll<HTMLElement>(".e")) {
        const ok = whole || hit(e.textContent ?? "");
        e.hidden = !ok;
        if (ok) k++;
      }
      for (const f of s.querySelectorAll<HTMLElement>("figure")) if (!f.closest(".e")) f.hidden = !whole;
      for (const h of s.querySelectorAll<HTMLElement>("h3:not(.e)")) if (!h.closest(".e")) h.hidden = !whole;
      for (const t of s.querySelectorAll<HTMLElement>("table")) t.hidden = !t.querySelector("tbody .e:not([hidden])");
      s.hidden = !k;
      n += k;
    }
    setFound(!words.length ? "" : n ? `Найдено: ${n}` : "Ничего не нашлось. Попробуйте другое слово, например «крюк» или «шокер».");
  }, []);

  useEffect(() => apply(q), [q, apply]);

  // Переход по разделам сбрасывает поиск, чтобы раздел был виден
  useEffect(() => {
    const clear = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a[data-pw-nav]")) setQ("");
    };
    document.addEventListener("click", clear);
    return () => document.removeEventListener("click", clear);
  }, []);

  return (
    <>
      <div className="container-void -mt-4 pb-8">
        <label htmlFor="pw-q" className="mb-2 block text-sm font-semibold text-ink">
          Поиск по вики
        </label>
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-faint" />
          <input
            id="pw-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Например, шокер"
            autoComplete="off"
            className="h-12 w-full rounded-xl border border-line-strong bg-void-900/80 pr-12 pl-11 text-base text-ink placeholder:text-ink-faint focus:border-rift-400 focus:ring-4 focus:ring-rift-500/15 focus:outline-none"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-white/5 hover:text-ink" aria-label="Очистить поиск">
              <X className="size-4" />
            </button>
          )}
        </div>
        <p role="status" className="mt-2 min-h-6 text-sm text-ink-muted">
          {found}
        </p>
      </div>
      <nav aria-label="Разделы вики" className="sticky top-16 z-30 border-y border-line bg-void-950/90 backdrop-blur-xl sm:top-18">
        {/* отступ сверху — чтобы гирлянда под шапкой не закрывала ссылки */}
        <div className="container-void flex gap-1 overflow-x-auto pt-4 pb-1.5 [scrollbar-width:thin]">
          {PROTOCOL_NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} data-pw-nav className="shrink-0 rounded-lg px-3 py-2 text-sm whitespace-nowrap text-ink-muted transition hover:bg-white/5 hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>
      <div ref={ref} className="pw" dangerouslySetInnerHTML={{ __html: PROTOCOL_HTML }} />
      <p className="container-void border-t border-line pt-6 text-sm text-ink-faint">{PROTOCOL_FOOTNOTE}</p>
    </>
  );
}
