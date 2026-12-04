"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function NewsSortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm text-ink-muted">
      Сортировка:
      <select
        value={value}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          p.set("sort", e.target.value);
          p.delete("page");
          router.push(`${pathname}?${p.toString()}`);
        }}
        className="h-10 rounded-xl border border-line-strong bg-void-900 px-3 text-ink focus:border-rift-400 focus:outline-none"
      >
        <option value="new">Сначала новые</option>
        <option value="old">Сначала старые</option>
        <option value="title">По названию</option>
      </select>
    </label>
  );
}
