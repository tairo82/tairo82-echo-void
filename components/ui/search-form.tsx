import { Search } from "lucide-react";

/** GET-форма поиска: работает без JavaScript, состояние — в URL. */
export function SearchForm({ action, defaultValue, placeholder, hidden }: { action: string; defaultValue?: string; placeholder: string; hidden?: Record<string, string | undefined> }) {
  return (
    <form action={action} method="get" role="search" className="relative w-full max-w-md">
      {hidden && Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-faint" />
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        maxLength={100}
        aria-label={placeholder}
        className="h-12 w-full rounded-xl border border-line-strong bg-void-900/80 pr-4 pl-11 text-[15px] text-ink placeholder:text-ink-faint focus:border-rift-400 focus:ring-4 focus:ring-rift-500/15 focus:outline-none"
      />
    </form>
  );
}
