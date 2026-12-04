"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  ["/account", "Обзор"],
  ["/account/minecraft", "Minecraft"],
  ["/account/settings", "Настройки"],
] as const;

export function AccountNav({ handle }: { handle: string }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto" aria-label="Личный кабинет">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn("shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition", pathname === href ? "bg-rift-500/15 text-rift-300" : "text-ink-muted hover:bg-white/5 hover:text-ink")}
        >
          {label}
        </Link>
      ))}
      <Link href={`/players/${handle}`} className="shrink-0 rounded-lg px-4 py-2 text-sm font-medium text-ink-muted hover:bg-white/5 hover:text-ink">
        Публичный профиль ↗
      </Link>
    </nav>
  );
}
