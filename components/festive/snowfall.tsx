"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSnowOff } from "./snow-pref";

/**
 * Падающий снег поверх страницы. Не перехватывает клики, не работает
 * при prefers-reduced-motion, на паузе, когда вкладка скрыта.
 */
export function Snowfall() {
  const off = useSnowOff();
  const ref = useRef<HTMLCanvasElement>(null);
  // Рисуем прямо в <body>: у шапки есть backdrop-filter, внутри неё fixed-элемент обрезался бы
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (off) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0;
    type F = { x: number; y: number; r: number; speed: number; drift: number; phase: number; a: number };
    let flakes: F[] = [];

    const make = (anywhere: boolean): F => {
      const r = Math.random() ** 2 * 2.6 + 0.7;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -10,
        r,
        speed: 18 + r * 16 + Math.random() * 10,
        drift: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        a: 0.35 + Math.random() * 0.5,
      };
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.min(140, Math.round((w * h) / 11000));
      if (flakes.length > target) flakes = flakes.slice(0, target);
      while (flakes.length < target) flakes.push(make(true));
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.x += Math.sin(t * 0.6 + f.phase) * f.drift * dt;
        if (f.y > h + 10) Object.assign(f, make(false));
        if (f.x < -10) f.x = w + 10;
        else if (f.x > w + 10) f.x = -10;
        ctx.beginPath();
        ctx.fillStyle = `rgba(226, 236, 255, ${f.a})`;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [off, mounted]);

  if (off || !mounted) return null;
  return createPortal(<canvas ref={ref} className="pointer-events-none fixed inset-0 z-40 h-full w-full" aria-hidden />, document.body);
}
