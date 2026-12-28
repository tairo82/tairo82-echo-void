"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
function days(n: number) {
  const m10 = n % 10, m100 = n % 100;
  return `${n} ${m10 === 1 && m100 !== 11 ? "день" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "дня" : "дней"}`;
}

/** Обратный отсчёт до открытия сервера. После наступления — «Открываемся». */
export function LaunchCountdown({ at }: { at: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return null;
  const left = new Date(at).getTime() - now;
  if (left <= 0) return <span className="font-semibold text-frost-300">Открываемся — следите за сообществом</span>;
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  return (
    <span>
      До открытия:{" "}
      <span className="font-display text-ink tabular-nums" role="timer">
        {d > 0 && `${days(d)} `}
        {pad(Math.floor((s % 86400) / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
      </span>
    </span>
  );
}
