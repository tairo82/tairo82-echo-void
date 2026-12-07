import Link from "next/link";
import { SantaHat } from "@/components/festive/santa-hat";

export function Logo({ name, logoUrl, festive }: { name: string; logoUrl?: string | null; festive?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label={`${name} — на главную`}>
      <span className="relative block size-9 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl || "/images/logo-mark.svg"} alt="" width={36} height={36} className="size-9 transition-transform duration-500 group-hover:rotate-[30deg]" />
        {festive && <SantaHat className="absolute -top-3 -left-2 w-6 -rotate-[18deg] drop-shadow-[0_2px_3px_rgb(0_0_0/0.5)]" />}
      </span>
      <span className="font-display text-[15px] font-semibold tracking-[0.18em] text-ink uppercase">{name}</span>
    </Link>
  );
}
