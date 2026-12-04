import Link from "next/link";
import { SeasonStatusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

type SeasonCardData = {
  slug: string;
  number: number;
  title: string;
  subtitle: string | null;
  description: string;
  coverUrl: string | null;
  status: string;
  startDate: Date | null;
  endDate: Date | null;
  accentColor: string;
};

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
export const roman = (n: number) => ROMAN[n] ?? String(n);

export function SeasonCard({ season }: { season: SeasonCardData }) {
  const upcoming = season.status === "UPCOMING";
  return (
    <article className="panel panel-interactive group relative flex h-full flex-col overflow-hidden" style={{ ["--accent" as string]: season.accentColor }}>
      <div className="relative aspect-[16/10] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={season.coverUrl || `/images/seasons/season-${Math.min(season.number, 5)}.svg`}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${upcoming ? "opacity-50 grayscale-[60%]" : ""}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-void-850 to-transparent" />
        <span className="absolute bottom-3 left-5 font-display text-6xl font-bold text-white/10">{roman(season.number)}</span>
        <div className="absolute top-4 left-4">
          <SeasonStatusBadge status={season.status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs tracking-[0.2em] text-ink-faint uppercase">{season.subtitle ?? `Сезон ${roman(season.number)}`}</p>
        <h3 className="mt-2 font-display text-xl font-semibold text-ink">
          <Link href={`/seasons/${season.slug}`} className="after:absolute after:inset-0">
            {season.title}
          </Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-muted">{season.description}</p>
        <p className="mt-auto pt-5 text-xs text-ink-faint">
          {season.startDate ? `${formatDate(season.startDate)}${season.endDate ? ` — ${formatDate(season.endDate)}` : " — наст. время"}` : "Дата старта будет объявлена"}
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-0.5 opacity-60" style={{ background: `linear-gradient(90deg, transparent, ${season.accentColor}, transparent)` }} />
    </article>
  );
}
