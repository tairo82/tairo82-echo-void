"use client";

import { useSyncExternalStore } from "react";

/** Личная настройка «снег выключен» — хранится только в браузере посетителя. */
const KEY = "echo-void:snow-off";
const EVENT = "echo-void:snow-pref";

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useSnowOff() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function setSnowOff(off: boolean) {
  try {
    if (off) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* хранилище недоступно — переключится только до перезагрузки */
  }
  window.dispatchEvent(new Event(EVENT));
}
