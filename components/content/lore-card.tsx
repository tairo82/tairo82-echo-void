import Link from "next/link";
import { Lock, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LORE_CATEGORY_LABELS } from "@/lib/labels";
import type { LoreCard as LoreCardData } from "@/features/lore/queries";
import { cn } from "@/lib/utils";

export function LoreCard({ item }: { item: LoreCardData }) {
  return (
    <article className={cn("panel panel-interactive group relative flex h-full flex-col overflow-hidden", item.locked && "border-dashed")}>
      <div className="relative aspect-[3/2] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.coverUrl || "/images/lore/history.svg"}
          alt=""
          loading="lazy"
          className={cn("h-full w-full object-cover transition duration-700 group-hover:scale-105", item.locked && "blur-md grayscale")}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-void-850 via-void-850/30 to-transparent" />
        {item.locked && (
          <div className="absolute inset-0 grid place-items-center">
            <span className="grid size-14 place-items-center rounded-2xl border border-rift-400/40 bg-void-950/70 text-rift-300 backdrop-blur">
              <Lock className="size-6" />
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge tone={item.category === "SECRET" ? "ember" : "rift"}>{LORE_CATEGORY_LABELS[item.category]}</Badge>
          {item.isSecret && !item.locked && (
            <Badge tone="success">
              <Eye className="size-3" /> Открыто
            </Badge>
          )}
          {item.eraLabel && <Badge>{item.eraLabel}</Badge>}
        </div>
        <h3 className="font-display text-lg font-semibold text-ink group-hover:text-rift-300">
          <Link href={`/lore/${item.slug}`} className="after:absolute after:inset-0">
            {item.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">{item.summary}</p>
        {item.lockHint && <p className="mt-auto pt-4 text-xs text-ember/80">Ключ: «{item.lockHint}»</p>}
      </div>
    </article>
  );
}
