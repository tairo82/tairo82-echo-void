"use client";

import { useEffect, useState } from "react";

/** Время сообщения по часам устройства: сегодня — «14:05», раньше — «3 дек., 14:05». */
export function messageTime(iso: string) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("ru-RU", sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Отрисовывается после загрузки страницы, чтобы показать время в часовом поясе пользователя. */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const [label, setLabel] = useState("");
  useEffect(() => setLabel(messageTime(iso)), [iso]);
  return (
    <time dateTime={iso} className={className}>
      {label}
    </time>
  );
}
