import Link from "next/link";

export function Logo({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label={`${name} — на главную`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoUrl || "/images/logo-mark.svg"} alt="" width={36} height={36} className="size-9 transition-transform duration-500 group-hover:rotate-[30deg]" />
      <span className="font-display text-[15px] font-semibold tracking-[0.18em] text-ink uppercase">{name}</span>
    </Link>
  );
}
