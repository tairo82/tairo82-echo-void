import * as Icons from "lucide-react";
import { RARITY_LABELS } from "@/lib/labels";
import { cn, formatDate } from "@/lib/utils";

const RARITY_STYLES: Record<string, { ring: string; text: string; glow: string }> = {
  COMMON: { ring: "border-rarity-common/40", text: "text-rarity-common", glow: "" },
  UNCOMMON: { ring: "border-rarity-uncommon/40", text: "text-rarity-uncommon", glow: "shadow-[0_0_24px_-6px_rgb(74_222_155/0.5)]" },
  RARE: { ring: "border-rarity-rare/50", text: "text-rarity-rare", glow: "shadow-[0_0_28px_-6px_rgb(108_184_255/0.6)]" },
  EPIC: { ring: "border-rarity-epic/60", text: "text-rarity-epic", glow: "shadow-[0_0_32px_-6px_rgb(182_156_255/0.7)]" },
  LEGENDARY: { ring: "border-rarity-legendary/60", text: "text-rarity-legendary", glow: "shadow-[0_0_36px_-4px_rgb(242_180_90/0.7)]" },
};

function toPascal(name: string) {
  return name.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase());
}

export function AchievementIcon({ icon, className }: { icon: string; className?: string }) {
  const Cmp = ((Icons as unknown as Record<string, Icons.LucideIcon>)[toPascal(icon)] ?? Icons.Sparkles) as Icons.LucideIcon;
  return <Cmp className={className} />;
}

export function RarityLabel({ rarity }: { rarity: string }) {
  return <span className={cn("text-[11px] font-semibold tracking-wider uppercase", RARITY_STYLES[rarity]?.text)}>{RARITY_LABELS[rarity]}</span>;
}

export function AchievementTile({
  a,
  earned,
  grantedAt,
  showHidden,
}: {
  a: { title: string; description: string; icon: string; rarity: string; hidden: boolean };
  earned: boolean;
  grantedAt?: Date | null;
  showHidden?: boolean;
}) {
  const st = RARITY_STYLES[a.rarity] ?? RARITY_STYLES.COMMON!;
  const concealed = a.hidden && !earned && !showHidden;
  return (
    <div className={cn("panel flex items-start gap-4 p-4 transition", !earned && "opacity-55")}>
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl border bg-void-900", st.ring, earned && st.glow)}>
        {concealed ? <Icons.HelpCircle className="size-5 text-ink-faint" /> : <AchievementIcon icon={a.icon} className={cn("size-5", st.text)} />}
      </span>
      <div className="min-w-0">
        <RarityLabel rarity={a.rarity} />
        <p className="line-clamp-2 font-semibold text-ink">{concealed ? "Скрытое достижение" : a.title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{concealed ? "Условие откроется после получения." : a.description}</p>
        {earned && grantedAt && <p className="mt-1.5 text-[11px] text-ink-faint">Получено {formatDate(grantedAt)}</p>}
      </div>
    </div>
  );
}
