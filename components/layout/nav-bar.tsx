"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, Shield, User, MessagesSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_LINKS } from "./nav-links";
import { Logo } from "./logo";
import { buttonClasses } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Garland } from "@/components/festive/garland";
import { SnowToggle } from "@/components/festive/snow-toggle";
import { Snowfall } from "@/components/festive/snowfall";

type NavUser = { displayName: string; handle: string; avatarUrl: string | null; isStaff: boolean; unread: number } | null;

export function NavBar({ projectName, logoUrl, user, festive = false }: { projectName: string; logoUrl: string | null; user: NavUser; festive?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled || open ? "border-b border-line bg-void-950/80 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:rounded-lg focus:bg-rift-600 focus:px-4 focus:py-2">
        Перейти к содержимому
      </a>
      <div className="container-void flex h-16 items-center justify-between gap-6 sm:h-18">
        <Logo name={projectName} logoUrl={logoUrl} festive={festive} />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                isActive(l.href) ? "text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              {l.label}
              {isActive(l.href) && (
                <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-[1px] h-px bg-gradient-to-r from-transparent via-rift-400 to-transparent" />
              )}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {festive && <SnowToggle />}
          {user ? (
            <>
              {user.isStaff && (
                <Link href="/admin" className={buttonClasses("ghost", "sm")} title="Панель администрации">
                  <Shield className="size-4" /> Админ
                </Link>
              )}
              <Link href="/account/messages" className={cn(buttonClasses("ghost", "sm"), "relative")} title="Личные сообщения" aria-label={user.unread ? `Личные сообщения, непрочитанных: ${user.unread}` : "Личные сообщения"}>
                <MessagesSquare className="size-4" />
                {user.unread > 0 && <span className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-rift-500 px-1 text-[10px] leading-4.5 font-semibold text-white">{user.unread > 9 ? "9+" : user.unread}</span>}
              </Link>
              <Link href="/account" className="flex items-center gap-2.5 rounded-xl border border-line-strong py-1 pr-3.5 pl-1 text-sm font-medium text-ink transition hover:border-rift-400/50">
                <Avatar src={user.avatarUrl} name={user.displayName} size={30} />
                {user.displayName}
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                Войти
              </Link>
              <Link href="/register" className={buttonClasses("primary", "sm")}>
                Регистрация
              </Link>
            </>
          )}
        </div>

        <button
          className="grid size-10 place-items-center rounded-xl border border-line-strong text-ink lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "calc(100dvh - 4rem)" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-y-auto border-t border-line lg:hidden"
            aria-label="Мобильная навигация"
          >
            <div className="container-void flex flex-col gap-1 py-6">
              {NAV_LINKS.map((l, i) => (
                <motion.div key={l.href} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }}>
                  <Link
                    href={l.href}
                    className={cn("block rounded-xl px-4 py-3.5 font-display text-lg", isActive(l.href) ? "bg-rift-500/10 text-rift-300" : "text-ink")}
                  >
                    {l.label}
                  </Link>
                </motion.div>
              ))}
              <div className="hairline my-4" />
              {user ? (
                <div className="flex flex-col gap-2">
                  <Link href="/account" className={buttonClasses("secondary", "lg")}>
                    <User className="size-4" /> Личный кабинет
                  </Link>
                  <Link href="/account/messages" className={buttonClasses("secondary", "lg")}>
                    <MessagesSquare className="size-4" /> Сообщения{user.unread > 0 ? ` (${user.unread})` : ""}
                  </Link>
                  {user.isStaff && (
                    <Link href="/admin" className={buttonClasses("ghost", "lg")}>
                      <Shield className="size-4" /> Панель администрации
                    </Link>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" className={buttonClasses("secondary", "lg")}>
                    Войти
                  </Link>
                  <Link href="/register" className={buttonClasses("primary", "lg")}>
                    Регистрация
                  </Link>
                </div>
              )}
              {festive && <SnowToggle withLabel className="mt-4 self-center" />}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
      {festive && !open && <Garland />}
      {festive && <Snowfall />}
    </header>
  );
}
