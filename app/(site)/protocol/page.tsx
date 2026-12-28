import type { Metadata } from "next";
import "@/styles/protocol.css";
import { PageHeader } from "@/components/ui/section-heading";
import { pageMetadata } from "@/lib/seo";
import { ProtocolWiki } from "@/features/protocol/protocol-wiki";
import { PROTOCOL_INTRO } from "@/features/protocol/content";

export const metadata: Metadata = pageMetadata({
  title: "Протокол выживания",
  description:
    "Вики режима «ЭХО: Протокол выживания»: один Охотник против шести или двое против двенадцати. Правила матча, Охотники, уровни и улучшения, специализации, ловушки, голоса Охотников, новогоднее событие, предметы, карты, магазин и команды.",
  path: "/protocol",
});

const HUNTERS = [
  ["shadow", "Тень"],
  ["carrier", "Носитель"],
  ["watcher", "Наблюдатель"],
  ["keeper", "Смотритель"],
  ["ringer", "Звонарь"],
  ["puppeteer", "Кукловод"],
  ["weaver", "Ткач"],
] as const;

export default function ProtocolPage() {
  return (
    <>
      <PageHeader eyebrow="Режим · хоррор" title="ЭХО: Протокол выживания" description={PROTOCOL_INTRO}>
        <ul className="grid max-w-5xl grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-7">
          {HUNTERS.map(([id, name]) => (
            <li key={id}>
              <a href="#hunters" data-pw-nav className="group block rounded-2xl border border-danger/20 bg-gradient-to-b from-danger/[0.12] to-transparent p-1.5 text-center transition hover:border-danger/50 sm:p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/protocol/${id}.png`} alt="" width={512} height={600} className="mx-auto block aspect-[6/7] w-full max-w-36 object-contain object-bottom transition duration-300 group-hover:-translate-y-1" />
                <span className="mt-2 block text-[0.625rem] font-semibold whitespace-nowrap text-ink sm:font-display sm:text-sm sm:font-normal lg:text-xs">{name}</span>
              </a>
            </li>
          ))}
        </ul>
      </PageHeader>
      <div className="pt-10">
        <ProtocolWiki />
      </div>
    </>
  );
}
