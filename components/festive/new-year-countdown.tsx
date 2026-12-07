"use client";

import { useEffect, useState } from "react";
import { newYearTarget } from "@/lib/festive";

function plural(n: number, forms: [string, string, string]) {
  const m10 = n % 10, m100 = n % 100;
  return forms[m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 1 : 2];
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Отсчёт до полуночи 1 января по Москве; после неё — поздравление. */
export function NewYearCountdown() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <span className="inline-block h-6" aria-hidden />;
  const { year, at } = newYearTarget(now);
  const left = at.getTime() - now.getTime();
  if (left <= 0) return <span className="font-display text-ember">С Новым {year} годом!</span>;

  const s = Math.floor(left / 1000);
  const days = Math.floor(s / 86400);
  const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return (
    <span>
      До {year} года по Москве:{" "}
      <span className="font-display text-ink tabular-nums" role="timer">
        {days > 0 && `${days} ${plural(days, ["день", "дня", "дней"])} `}
        {hms}
      </span>
    </span>
  );
}
