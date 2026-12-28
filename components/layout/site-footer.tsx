import Link from "next/link";
import { getSettings, serverAddressLabel } from "@/lib/settings";
import { Logo } from "./logo";
import { CopyIpButton } from "@/features/server/copy-ip-button";
import { launchText } from "@/lib/launch";

export async function SiteFooter() {
  const s = await getSettings();
  const socials = [
    { label: "Discord", url: s.discordUrl },
    { label: "Telegram", url: s.telegramUrl },
    { label: "YouTube", url: s.youtubeUrl },
    { label: "ВКонтакте", url: s.vkUrl },
    { label: "TikTok", url: s.tiktokUrl },
  ].filter((x): x is { label: string; url: string } => !!x.url);

  const columns = [
    { title: "Мир", links: [["/seasons", "Сезоны"], ["/lore", "Лор"], ["/lore/category/timeline", "Хронология"], ["/news", "Новости"]] },
    { title: "Игрокам", links: [["/server", "Сервер"], ["/mods", "Скачать моды"], ["/protocol", "Протокол выживания"], ["/docs/how-to-connect", "Как подключиться"], ["/docs/beginner-guide", "Руководство новичка"], ["/players", "Игроки"]] },
    { title: "Документы", links: [["/docs/server-rules", "Правила сервера"], ["/docs/community-rules", "Правила сообщества"], ["/docs/privacy", "Конфиденциальность"], ["/docs/terms", "Соглашение"]] },
  ];

  return (
    <footer className="relative mt-24 border-t border-line bg-void-950">
      <div className="hairline absolute inset-x-0 top-0" />
      <div className="container-void grid gap-12 py-16 md:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Logo name={s.projectName} logoUrl={s.logoUrl} />
          <p className="mt-5 text-sm leading-relaxed text-ink-muted">{s.tagline}</p>
          <div className="mt-6">
            {s.serverLaunched ? (
              <CopyIpButton address={serverAddressLabel(s)} compact />
            ) : (
              <p className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink-muted">
                <span className="size-1.5 rounded-full bg-frost-400" /> Скоро открытие · {launchText(s)}
              </p>
            )}
          </div>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {socials.map((x) => (
                <li key={x.label}>
                  <a href={x.url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink-muted transition hover:border-rift-400/50 hover:text-ink">
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns.map((c) => (
            <div key={c.title}>
              <p className="eyebrow mb-4 !text-[0.62rem] !text-ink-faint">{c.title}</p>
              <ul className="space-y-2.5">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href!} className="text-sm text-ink-muted transition hover:text-ink">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-void flex flex-col gap-2 py-6 text-xs text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {s.projectName}. Все права защищены.</p>
          <p>Не является официальным продуктом Minecraft. Не одобрено и не связано с Mojang или Microsoft.</p>
        </div>
      </div>
    </footer>
  );
}
