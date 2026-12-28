"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { ArrowRight, CalendarClock, ChevronDown, Sparkles, Users } from "lucide-react";
import type { CommunityLink } from "@/lib/launch";
import { LaunchCountdown } from "./launch-countdown";
import { NewYearCountdown } from "@/components/festive/new-year-countdown";
import { ParticleField } from "@/components/effects/particle-field";
import { buttonClasses } from "@/components/ui/button";
import { CopyIpButton } from "@/features/server/copy-ip-button";
import { ServerStatusStrip } from "@/features/server/server-status-strip";

export function Hero({
  title,
  tagline,
  address,
  version,
  heroImage,
  festiveGreeting,
  prelaunch,
}: {
  title: string;
  tagline: string;
  address: string;
  version: string;
  heroImage: string;
  /** Текст поздравления, если включено новогоднее оформление */
  festiveGreeting?: string | null;
  /** Сервер ещё не открыт: вместо IP и статуса — «Скоро открытие» и ссылка на сообщество */
  prelaunch?: { text: string; community: CommunityLink; at?: string | null } | null;
}) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const words = title.toUpperCase().split(/\s+/);

  return (
    <section ref={ref} className="relative isolate flex min-h-[100svh] items-center overflow-hidden pt-24 pb-16">
      {/* Фон: арт + туманность + частицы */}
      <motion.div style={{ y }} className="absolute inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroImage} alt="" className="h-full w-full scale-110 object-cover opacity-55" fetchPriority="high" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_10%,rgb(4_4_8/0.6)_60%,rgb(4_4_8)_100%)]" />
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-grid opacity-30" aria-hidden />
      <ParticleField className="absolute inset-0 -z-10 h-full w-full" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[min(80vw,720px)] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-rift-400/10" aria-hidden>
        <div className="absolute inset-[12%] rounded-full border border-dashed border-frost-400/10" />
        <div className="absolute top-0 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rift-300 shadow-[0_0_20px_6px_rgb(139_92_246/0.6)]" />
      </div>

      <motion.div style={{ opacity: fade }} className="container-void relative flex flex-col items-center text-center">
        {festiveGreeting && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="mb-8 flex max-w-xl flex-col items-center gap-1.5 rounded-2xl border border-ember/25 bg-ember/[0.06] px-5 py-3 text-sm text-ink-muted shadow-[0_0_40px_-12px] shadow-ember/40 backdrop-blur-sm"
          >
            <p className="flex items-center gap-2 text-ink">
              <Sparkles className="size-4 shrink-0 text-ember" /> {festiveGreeting}
            </p>
            <NewYearCountdown />
          </motion.div>
        )}
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="eyebrow mb-6">
          Minecraft · Сюжетное выживание
        </motion.p>

        <h1 className="font-display text-[clamp(2.4rem,9vw,7.5rem)] leading-[0.95] font-bold tracking-[-0.03em]" aria-label={title}>
          {words.map((word, wi) => (
            <span key={wi} className="inline-block whitespace-nowrap" aria-hidden>
              {Array.from(word).map((ch, i) => (
                <motion.span
                  key={i}
                  className="text-glow inline-block"
                  initial={{ opacity: 0, y: 30, filter: "blur(12px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.9, delay: 0.15 + (wi * 4 + i) * 0.045, ease: [0.22, 1, 0.36, 1] }}
                >
                  {ch}
                </motion.span>
              ))}
              {wi < words.length - 1 && <span className="inline-block w-[0.3em]" />}
            </span>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.9 }}
          className="mt-8 max-w-2xl text-lg leading-relaxed text-ink-muted italic sm:text-xl"
        >
          «{tagline}»
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.15 }}
          className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
        >
          {prelaunch ? (
            <a
              href={prelaunch.community.href}
              {...(prelaunch.community.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
            >
              <Users className="size-4" /> Присоединиться к сообществу
            </a>
          ) : (
            <Link href="/server" className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
              Начать приключение <ArrowRight className="size-4" />
            </Link>
          )}
          <Link href="/lore" className={buttonClasses("secondary", "lg", "w-full sm:w-auto")}>
            Узнать историю
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.35 }}
          className="mt-12 flex w-full max-w-3xl flex-col items-stretch gap-3 md:flex-row md:items-center"
        >
          {prelaunch ? (
            <div className="panel flex w-full flex-col items-center gap-2 px-6 py-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                <span className="inline-flex items-center gap-2 font-display text-sm tracking-[0.2em] whitespace-nowrap text-frost-300 uppercase">
                  <span className="size-2 animate-pulse-soft rounded-full bg-frost-400" /> Скоро открытие
                </span>
                <span className="inline-flex items-center gap-2 text-sm text-ink-muted">
                  <CalendarClock className="size-4 shrink-0 text-ink-faint" /> {prelaunch.text}
                </span>
              </div>
              {prelaunch.at && (
                <span className="text-sm whitespace-nowrap text-ink-muted">
                  <LaunchCountdown at={prelaunch.at} />
                </span>
              )}
            </div>
          ) : (
            <>
              <CopyIpButton address={address} className="justify-between md:justify-start" />
              <div className="flex-1">
                <ServerStatusStrip configuredVersion={version} />
              </div>
            </>
          )}
        </motion.div>
      </motion.div>

      <a href="#about" className="absolute bottom-6 left-1/2 -translate-x-1/2 text-ink-faint transition hover:text-ink" aria-label="Прокрутить вниз">
        <ChevronDown className="size-6 animate-bounce" />
      </a>
    </section>
  );
}
