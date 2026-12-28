"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { ImageField } from "@/components/admin/image-field";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/types";
import { toMoscowInput } from "@/lib/launch";

type S = {
  projectName: string; tagline: string; serverAddress: string; serverPort: number; minecraftVersion: string; statusEnabled: boolean; registrationOpen: boolean;
  discordUrl: string | null; telegramUrl: string | null; youtubeUrl: string | null; vkUrl: string | null; tiktokUrl: string | null;
  logoUrl: string | null; heroImageUrl: string | null; ogImageUrl: string | null;
  festiveMode: string; festiveGreeting: string; serverLaunched: boolean; launchDate: Date | null;
};

export function SettingsForm({ action, s: v }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; s: S }) {
  const box = "panel space-y-5 p-5 sm:p-7";
  return (
    <AdminForm action={action} className="space-y-8">
      {(s) => (
        <>
          <section className={box}>
            <h2 className="font-display text-ink">Проект</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Название" name="projectName" errors={s.fieldErrors?.projectName}><Input name="projectName" defaultValue={v.projectName} /></Field>
              <Field label="Слоган" name="tagline" errors={s.fieldErrors?.tagline}><Input name="tagline" defaultValue={v.tagline} /></Field>
            </div>
            <Checkbox name="registrationOpen" defaultChecked={v.registrationOpen} label="Регистрация открыта" />
          </section>
          <section className={box}>
            <h2 className="font-display text-ink">Minecraft-сервер</h2>
            <div className="grid gap-5 sm:grid-cols-[1fr_140px_180px]">
              <Field label="Адрес (IP или домен)" name="serverAddress" errors={s.fieldErrors?.serverAddress}><Input name="serverAddress" defaultValue={v.serverAddress} /></Field>
              <Field label="Порт" name="serverPort" errors={s.fieldErrors?.serverPort}><Input name="serverPort" type="number" defaultValue={v.serverPort} /></Field>
              <Field label="Версия Minecraft" name="minecraftVersion" errors={s.fieldErrors?.minecraftVersion}><Input name="minecraftVersion" defaultValue={v.minecraftVersion} /></Field>
            </div>
            <Checkbox name="statusEnabled" defaultChecked={v.statusEnabled} label="Проверять статус сервера (Server List Ping) и показывать онлайн" />
            <div className="rounded-xl border border-line p-4 sm:p-5">
              <Checkbox
                name="serverLaunched"
                defaultChecked={v.serverLaunched}
                label={<><b className="text-ink">Сервер открыт для игроков.</b> Пока галочка снята, сайт показывает «Скоро открытие»: без IP, статуса и инструкции по подключению, с кнопкой «Присоединиться к сообществу» (ведёт на первую указанную соцсеть, иначе на регистрацию).</>}
              />
              <Field label="Дата и время открытия (по Москве)" name="launchDate" errors={s.fieldErrors?.launchDate} hint="Оставьте пустым, чтобы показывать «Дата открытия будет объявлена». Без времени — только дата." className="mt-4 max-w-sm">
                <Input id="launchDate" name="launchDate" type="datetime-local" defaultValue={toMoscowInput(v.launchDate)} />
              </Field>
            </div>
          </section>
          <section className={box}>
            <h2 className="font-display text-ink">Сообщество и соцсети</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {([["discordUrl", "Discord (приглашение)"], ["telegramUrl", "Telegram"], ["youtubeUrl", "YouTube"], ["vkUrl", "ВКонтакте"], ["tiktokUrl", "TikTok"]] as const).map(([k, l]) => (
                <Field key={k} label={l} name={k} errors={s.fieldErrors?.[k]}><Input name={k} defaultValue={v[k] ?? ""} placeholder="https://…" /></Field>
              ))}
            </div>
          </section>
          <section className={box}>
            <h2 className="font-display text-ink">Изображения</h2>
            <ImageField name="logoUrl" label="Логотип (квадрат)" defaultValue={v.logoUrl} kind="branding" errors={s.fieldErrors?.logoUrl} />
            <ImageField name="heroImageUrl" label="Фон главного экрана" defaultValue={v.heroImageUrl} kind="branding" errors={s.fieldErrors?.heroImageUrl} />
            <ImageField name="ogImageUrl" label="Изображение для соцсетей (Open Graph, 1200×630)" defaultValue={v.ogImageUrl} kind="branding" errors={s.fieldErrors?.ogImageUrl} />
          </section>
          <section className={box}>
            <h2 className="font-display text-ink">Новогоднее оформление</h2>
            <p className="text-sm text-ink-muted">Снег, гирлянда под шапкой, колпак на логотипе и поздравление с отсчётом до Нового года на главной. Посетитель может выключить снег у себя кнопкой со снежинкой.</p>
            <div className="grid gap-5 sm:grid-cols-[240px_1fr]">
              <Field label="Когда показывать" name="festiveMode" errors={s.fieldErrors?.festiveMode}>
                <Select id="festiveMode" name="festiveMode" defaultValue={v.festiveMode}>
                  <option value="auto">Автоматически: 1 декабря — 14 января</option>
                  <option value="on">Всегда включено</option>
                  <option value="off">Выключено</option>
                </Select>
              </Field>
              <Field label="Поздравление на главной" name="festiveGreeting" errors={s.fieldErrors?.festiveGreeting} hint="До 200 символов">
                <Input id="festiveGreeting" name="festiveGreeting" defaultValue={v.festiveGreeting} maxLength={200} />
              </Field>
            </div>
          </section>
          <SubmitButton size="lg">Сохранить настройки</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}
