import Link from "next/link";
import { VoidBackdrop } from "@/components/effects/void-backdrop";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-[100svh] items-center justify-center px-4 text-center">
      <div className="absolute inset-0 -z-10"><VoidBackdrop /></div>
      <div>
        <p className="eyebrow">Ошибка 404</p>
        <h1 className="text-glow mt-6 font-display text-7xl font-bold sm:text-9xl">404</h1>
        <p className="mt-6 text-xl text-ink">Эта страница растворилась в Пустоте</p>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">Возможно, её никогда не было. А возможно, она ещё не случилась.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonClasses("primary", "lg")}>На главную</Link>
          <Link href="/lore" className={buttonClasses("secondary", "lg")}>В энциклопедию</Link>
        </div>
      </div>
    </div>
  );
}
