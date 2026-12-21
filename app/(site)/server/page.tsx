import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Download,
  MonitorPlay,
  Server,
  Terminal,
  Users,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { communityLink, launchText } from "@/lib/launch";
import { db } from "@/lib/db";
import { getSettings, serverAddressLabel } from "@/lib/settings";
import { PageHeader, SectionHeading } from "@/components/ui/section-heading";
import { Accordion } from "@/components/ui/accordion";
import { Markdown } from "@/components/ui/markdown";
import { Reveal } from "@/components/effects/reveal";
import { CopyIpButton } from "@/features/server/copy-ip-button";
import { ServerStatusPanel } from "@/features/server/server-status-panel";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Сервер",
  description:
    "IP, версия, статус и онлайн сервера «Эхо Пустоты». Как подключиться, правила и ответы на вопросы.",
  path: "/server",
});

const FEATURES = [
  [
    "Сюжетные сезоны",
    "Пять глав истории с уникальными механиками, событиями и финалами.",
  ],
  ["Разломы и ритуалы", "Динамические кооперативные события, меняющие мир."],
  ["Фракции", "Хранители и Орден Отзвука — выбор, влияющий на сюжет."],
  [
    "Профиль на сайте",
    "Достижения, статистика и сюжетный прогресс синхронизируются с сервером.",
  ],
  ["Честный баланс", "Никаких платных преимуществ в игровом процессе."],
  ["Активная администрация", "Модерация, поддержка и регулярные события."],
];

export default async function ServerPage() {
  const [settings, rules, faq] = await Promise.all([
    getSettings(),
    db.docPage.findUnique({ where: { slug: "server-rules" } }),
    db.faqItem.findMany({
      where: { published: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  const address = serverAddressLabel(settings);
  const steps = [
    {
      icon: Download,
      title: "Запустите Minecraft",
      text: `Java Edition версии ${settings.minecraftVersion}.`,
    },
    {
      icon: Server,
      title: "Сетевая игра",
      text: "Нажмите «Сетевая игра» → «Добавить сервер».",
    },
    {
      icon: Terminal,
      title: "Введите адрес",
      text: `Вставьте ${address} в поле «Адрес сервера».`,
    },
    {
      icon: MonitorPlay,
      title: "Подключитесь",
      text: "Нажмите «Готово» и выберите сервер в списке.",
    },
  ];

  const launched = settings.serverLaunched;
  const community = communityLink(settings);

  return (
    <>
      <PageHeader
        eyebrow={launched ? "Сервер" : "Скоро открытие"}
        title="Врата в Пустоту"
        description={
          launched
            ? "Всё, что нужно знать, чтобы начать путь: адрес, версия, статус и правила."
            : "Сервер в разработке. Здесь появятся адрес и статус, как только он откроется."
        }
      >
        {launched ? (
          <CopyIpButton address={address} />
        ) : (
          <a
            href={community.href}
            {...(community.external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className={buttonClasses("primary", "lg")}
          >
            <Users className="size-4" /> Присоединиться к сообществу
          </a>
        )}
      </PageHeader>

      {!launched && (
        <section className="py-16 sm:py-20">
          <div className="container-void">
            <Reveal>
              <div className="panel flex flex-col items-start gap-5 p-7 sm:flex-row sm:items-center sm:p-10">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-frost-400/30 bg-frost-500/10 text-frost-300">
                  <CalendarClock className="size-7" />
                </span>
                <div>
                  <h2 className="font-display text-xl text-ink">
                    {launchText(settings)}
                  </h2>
                  <p className="mt-2 text-ink-muted">
                    Сервер ещё не принимает игроков. Зарегистрируйтесь на сайте
                    и следите за новостями
                    {community.external ? ` и в ${community.label}` : ""} — о
                    старте объявим заранее. Версия: Minecraft Java Edition{" "}
                    {settings.minecraftVersion}.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {launched && (
        <>
          <section className="py-16 sm:py-20">
            <div className="container-void grid gap-8 lg:grid-cols-[1.3fr_1fr]">
              <Reveal>
                <h2 className="mb-5 font-display text-xl text-ink">
                  Статус сервера
                </h2>
                <ServerStatusPanel
                  configuredVersion={settings.minecraftVersion}
                />
              </Reveal>
              <Reveal delay={0.1}>
                <h2 className="mb-5 font-display text-xl text-ink">
                  Данные для подключения
                </h2>
                <dl className="panel divide-y divide-line">
                  {[
                    ["Адрес", address],
                    ["Версия", settings.minecraftVersion],
                    ["Издание", "Java Edition"],
                    [
                      "Регистрация на сайте",
                      settings.registrationOpen
                        ? "Открыта"
                        : "Временно закрыта",
                    ],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-4 px-6 py-4"
                    >
                      <dt className="text-sm text-ink-muted">{k}</dt>
                      <dd className="text-right font-semibold text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>
          </section>

          <section id="connect" className="py-16 sm:py-20">
            <div className="container-void">
              <SectionHeading
                eyebrow="Как подключиться"
                title="Четыре шага до Разлома"
              />
              <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {steps.map((s, i) => (
                  <Reveal key={s.title} delay={i * 0.07}>
                    <li className="panel relative h-full p-6">
                      <span className="absolute top-5 right-6 font-display text-4xl font-bold text-white/5">
                        {i + 1}
                      </span>
                      <s.icon className="size-6 text-rift-300" />
                      <h3 className="mt-5 font-display text-ink">{s.title}</h3>
                      <p className="mt-2 text-sm text-ink-muted">{s.text}</p>
                    </li>
                  </Reveal>
                ))}
              </ol>
              <Link
                href="/docs/how-to-connect"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-rift-300 hover:text-rift-400"
              >
                Подробная инструкция и привязка аккаунта{" "}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </section>
        </>
      )}

      <section className="py-16 sm:py-20">
        <div className="container-void">
          <SectionHeading
            eyebrow="Особенности"
            title="Что делает сервер особенным"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([t, d], i) => (
              <Reveal key={t} delay={(i % 3) * 0.06}>
                <div className="panel h-full p-6">
                  <h3 className="font-display text-ink">{t}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {rules && (
        <section id="rules" className="py-16 sm:py-20">
          <div className="container-void">
            <SectionHeading
              eyebrow="Правила"
              title={rules.title}
              description={rules.summary}
              action={
                <Link
                  href={`/docs/${rules.slug}`}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-rift-300"
                >
                  <BookOpen className="size-4" /> Открыть отдельно
                </Link>
              }
            />
            <div className="panel max-h-[560px] overflow-y-auto p-6 sm:p-10">
              <Markdown>{rules.content}</Markdown>
            </div>
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section id="faq" className="py-16 sm:py-20">
          <div className="container-void max-w-4xl">
            <SectionHeading
              eyebrow="FAQ"
              title="Частые вопросы"
              align="center"
            />
            <Accordion items={faq} />
          </div>
        </section>
      )}
    </>
  );
}
