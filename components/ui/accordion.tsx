import { Plus } from "lucide-react";

/** Аккордеон на <details>: работает без JavaScript и доступен для скринридеров. */
export function Accordion({ items }: { items: { id: string; question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-void-850/60">
      {items.map((it) => (
        <details key={it.id} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-5 py-5 text-left font-semibold text-ink transition hover:bg-white/[0.02] sm:px-7 [&::-webkit-details-marker]:hidden">
            {it.question}
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line-strong text-rift-300 transition-transform duration-300 group-open:rotate-45">
              <Plus className="size-4" />
            </span>
          </summary>
          <p className="px-5 pb-6 leading-relaxed text-ink-muted sm:px-7">{it.answer}</p>
        </details>
      ))}
    </div>
  );
}
