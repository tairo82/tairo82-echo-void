import { SEASON_EVENT_KIND_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import { Reveal } from "@/components/effects/reveal";

const KIND_COLORS: Record<string, string> = {
  STORY: "bg-rift-400 shadow-[0_0_14px_3px_rgb(139_92_246/0.6)]",
  EVENT: "bg-frost-400 shadow-[0_0_14px_3px_rgb(108_184_255/0.5)]",
  UPDATE: "bg-success shadow-[0_0_14px_3px_rgb(74_222_155/0.45)]",
  MILESTONE: "bg-ember shadow-[0_0_14px_3px_rgb(242_180_90/0.5)]",
};

/** Вертикальная хронология событий сезона (на десктопе — чередование сторон). */
export function Timeline({ events }: { events: { id: string; title: string; description: string; date: Date; kind: string }[] }) {
  return (
    <ol className="relative">
      <span className="absolute top-0 bottom-0 left-[7px] w-px bg-gradient-to-b from-rift-500/60 via-line-strong to-transparent md:left-1/2" aria-hidden />
      {events.map((e, i) => {
        const right = i % 2 === 1;
        return (
          <li key={e.id} className="relative mb-10 pl-10 md:grid md:grid-cols-2 md:gap-12 md:pl-0">
            <span className={`absolute top-2 left-0 size-[15px] rounded-full border-2 border-void-950 md:left-1/2 md:-translate-x-1/2 ${KIND_COLORS[e.kind] ?? KIND_COLORS.STORY}`} />
            <Reveal className={right ? "md:col-start-2" : "md:text-right"} y={16}>
              <time dateTime={e.date.toISOString()} className="text-xs tracking-wider text-ink-faint uppercase">
                {formatDate(e.date)} · {SEASON_EVENT_KIND_LABELS[e.kind]}
              </time>
              <h3 className="mt-1.5 font-display text-lg text-ink">{e.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{e.description}</p>
            </Reveal>
          </li>
        );
      })}
    </ol>
  );
}
