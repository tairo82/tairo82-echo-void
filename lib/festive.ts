/**
 * Новогоднее оформление. Режим «auto» включает его с 1 декабря по 14 января
 * по московскому времени (до Старого Нового года включительно).
 * Модуль без зависимостей от сервера: используется и в тестах.
 */
export const FESTIVE_MODES = ["auto", "on", "off"] as const;
export type FestiveMode = (typeof FESTIVE_MODES)[number];

const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Дата по Москве (UTC+3 круглый год). */
export function moscowParts(now: Date) {
  const d = new Date(now.getTime() + MSK_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function isFestiveSeason(now: Date = new Date()) {
  const { month, day } = moscowParts(now);
  return month === 12 || (month === 1 && day <= 14);
}

export function festiveActive(mode: string, now: Date = new Date()) {
  if (mode === "on") return true;
  if (mode === "off") return false;
  return isFestiveSeason(now);
}

/** Ближайшая полночь 1 января по Москве (в декабре) или наступивший Новый год (в январе). */
export function newYearTarget(now: Date = new Date()) {
  const { year, month } = moscowParts(now);
  const nyYear = month === 12 ? year + 1 : year;
  return { year: nyYear, at: new Date(Date.UTC(nyYear, 0, 1) - MSK_OFFSET_MS) };
}
