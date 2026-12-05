"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  ["/account", "Обзор"],
  ["/account/messages", "Сообщения"],
  ["/account/minecraft", "Minecraft"],
  ["/account/settings", "Настройки"],
] as const;

export function AccountNav({ handle, unread = 0 }: { handle: string; unread?: number }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/account" ? pathname === href : pathname === href || pathname.startsWith(href + "/"));
  return (
    <nav className="flex gap-1 overflow-x-auto" aria-label="Личный кабинет">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? "page" : undefined}
          className={cn("shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition", active(href) ? "bg-rift-500/15 text-rift-300" : "text-ink-muted hover:bg-white/5 hover:text-ink")}
        >
          {label}
          {href === "/account/messages" && unread > 0 && (
            <span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-rift-500 px-1.5 text-[11px] leading-5 font-semibold text-white">{unread > 99 ? "99+" : unread}</span>
          )}
        </Link>
      ))}
      <Link href={`/players/${handle}`} className="shrink-0 rounded-lg px-4 py-2 text-sm font-medium text-ink-muted hover:bg-white/5 hover:text-ink">
        Публичный профиль ↗
      </Link>
    </nav>
  );
}
