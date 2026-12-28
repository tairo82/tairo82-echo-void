import type { Metadata } from "next";
import { Download, ExternalLink } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/ui/section-heading";
import { buttonClasses } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { MOD_GROUPS, OWN_MODS, PACK, type ModItem } from "@/features/mods/data";

export const metadata: Metadata = pageMetadata({
  title: "Моды",
  description: `Сборка модов сервера «Эхо Пустоты» для Minecraft ${PACK.minecraft} и NeoForge: установка одним файлом или вручную.`,
  path: "/mods",
});

const STEPS = [
  ["Поставьте лаунчер", "Подойдёт Modrinth App или Prism Launcher: они умеют открывать файлы .mrpack."],
  ["Скачайте сборку", "Нажмите кнопку «Скачать сборку» вверху страницы."],
  ["Импортируйте файл", "Создайте в лаунчере новую сборку из файла и выберите скачанный .mrpack. NeoForge и остальные моды загрузятся сами."],
  ["Запустите игру", "Выделите игре 6 ГБ памяти в настройках лаунчера и нажмите «Играть»."],
] as const;

const size = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} КБ` : `${(b / 1e6).toFixed(1).replace(".", ",")} МБ`);

function ModList({ mods }: { mods: ModItem[] }) {
  return (
    <ul className="panel divide-y divide-line">
      {mods.map((m) => (
        <li key={m.url} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {m.page ? (
              <a href={m.page} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-rift-300">
                {m.name} <ExternalLink className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
              </a>
            ) : (
              <span className="font-semibold text-ink">{m.name}</span>
            )}
            <p className="mt-1 text-sm text-ink-muted">{m.note}</p>
          </div>
          <a href={m.url} download aria-label={`Скачать ${m.name}`} className={buttonClasses("secondary", "sm", "shrink-0")}>
            <Download className="size-4" aria-hidden /> {size(m.size)}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function ModsPage() {
  return (
    <>
      <PageHeader
        eyebrow={`Minecraft ${PACK.minecraft} · NeoForge ${PACK.neoforge}`}
        title="Моды сервера"
        description="Все моды для игры на «Эхо Пустоты» в одном файле. Набор и версии у игрока должны совпадать с сервером."
      >
        <div className="flex flex-wrap gap-3">
          <a href={PACK.file} download className={buttonClasses("primary", "lg")}>
            <Download className="size-5" aria-hidden /> Скачать сборку
          </a>
          <a href="#manual" className={buttonClasses("secondary", "lg")}>
            Установить вручную
          </a>
        </div>
      </PageHeader>

      <section className="py-16 sm:py-20">
        <div className="container-void">
          <SectionHeading title="Установка за четыре шага" />
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="panel h-full p-6">
                <span className="font-display text-2xl font-bold text-rift-300">{i + 1}</span>
                <h3 className="mt-4 font-display text-ink">{title}</h3>
                <p className="mt-2 text-sm text-ink-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="manual" className="scroll-mt-24 pb-16 sm:pb-20">
        <div className="container-void">
          <SectionHeading
            title="Состав и ручная установка"
            description={`Установите NeoForge ${PACK.neoforge} и Java 21, скачайте все файлы ниже и положите их в папку mods. Моды других авторов скачиваются с Modrinth.`}
          />
          <div className="grid items-start gap-8 lg:grid-cols-2">
            {[{ title: "Моды «Эхо Пустоты»", mods: OWN_MODS }, ...MOD_GROUPS].map((g) => (
              <div key={g.title} className={g.mods.length > 10 ? "lg:row-span-3" : undefined}>
                <h3 className="mb-4 font-display text-lg text-ink">{g.title}</h3>
                <ModList mods={g.mods} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
