"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, FileText, Gauge, Globe, History, Layers, Menu, Newspaper, ScrollText, Settings, Trophy, Users, X, HelpCircle, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Обзор", icon: Gauge, perm: "admin.access" },
  { href: "/admin/news", label: "Новости", icon: Newspaper, perm: "news.manage" },
  { href: "/admin/seasons", label: "Сезоны", icon: Layers, perm: "seasons.manage" },
  { href: "/admin/lore", label: "Лор", icon: BookOpen, perm: "lore.manage" },
  { href: "/admin/story-flags", label: "Сюжетные флаги", icon: KeyRound, perm: "lore.secret" },
  { href: "/admin/achievements", label: "Достижения", icon: Trophy, perm: "achievements.manage" },
  { href: "/admin/users", label: "Игроки", icon: Users, perm: "users.view" },
  { href: "/admin/docs", label: "Документы", icon: FileText, perm: "docs.manage" },
  { href: "/admin/faq", label: "FAQ", icon: HelpCircle, perm: "docs.manage" },
  { href: "/admin/settings", label: "Настройки", icon: Settings, perm: "settings.manage" },
  { href: "/admin/audit", label: "Журнал действий", icon: History, perm: "audit.view" },
] as const;

export function AdminNav({ permissions, user }: { permissions: string[]; user: { displayName: string; role: string } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = ITEMS.filter((i) => permissions.includes(i.perm));
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  const list = (
    <nav className="flex flex-col gap-0.5" aria-label="Администрирование">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          onClick={() => setOpen(false)}
          className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition", active(i.href) ? "bg-rift-500/15 text-rift-300" : "text-ink-muted hover:bg-white/5 hover:text-ink")}
        >
          <i.icon className="size-4" /> {i.label}
        </Link>
      ))}
      <div className="hairline my-3" />
      <Link href="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink-muted hover:bg-white/5 hover:text-ink">
        <Globe className="size-4" /> На сайт
      </Link>
    </nav>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-void-900 lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-line px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-mark.svg" alt="" className="size-7" />
          <span className="font-display text-xs tracking-[0.2em] text-ink uppercase">Управление</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{list}</div>
        <div className="border-t border-line p-4 text-xs text-ink-faint">
          <ScrollText className="mb-1 inline size-3" /> {user.displayName} · {user.role}
        </div>
      </aside>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-void-900/90 px-4 backdrop-blur lg:hidden">
        <span className="font-display text-xs tracking-[0.2em] text-ink uppercase">Управление</span>
        <button onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-lg border border-line-strong" aria-label="Меню" aria-expanded={open}>
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </header>
      {open && <div className="fixed inset-x-0 top-14 bottom-0 z-40 overflow-y-auto bg-void-900 p-4 lg:hidden">{list}</div>}
    </>
  );
}
