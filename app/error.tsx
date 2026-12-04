"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-[100svh] items-center justify-center px-4 text-center">
      <div>
        <p className="eyebrow">Сбой резонанса</p>
        <h1 className="mt-6 font-display text-4xl font-bold text-ink sm:text-5xl">Что-то пошло не так</h1>
        <p className="mx-auto mt-4 max-w-md text-ink-muted">Мы уже знаем о проблеме. Попробуйте обновить страницу.</p>
        {error.digest && <p className="mt-3 font-mono text-xs text-ink-faint">Код: {error.digest}</p>}
        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={reset}>Повторить</Button>
          <a href="/" className="inline-flex h-11 items-center rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink">На главную</a>
        </div>
      </div>
    </div>
  );
}
