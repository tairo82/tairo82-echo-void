"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Copy, Check } from "lucide-react";
import { Field, FormAlert, Input, Textarea, Checkbox } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { useToast } from "@/components/ui/toast";
import type { ActionState } from "@/types";
import {
  cancelLinkAction,
  changePasswordAction,
  createLinkCodeAction,
  markNotificationsReadAction,
  removeAvatarAction,
  revokeSessionAction,
  unlinkMinecraftAction,
  updateProfileAction,
  uploadAvatarAction,
} from "./actions";
import { resendVerificationAction } from "@/features/auth/actions";

const init: ActionState = {};

function useToastOnResult(state: ActionState) {
  const toast = useToast();
  useEffect(() => {
    if (state.ok && state.message) toast(state.message, "success");
    else if (state.error) toast(state.error, "error");
  }, [state, toast]);
}

export function ProfileForm({ displayName, bio, profilePublic, allowMessages }: { displayName: string; bio: string | null; profilePublic: boolean; allowMessages: boolean }) {
  const [state, action] = useActionState(updateProfileAction, init);
  useToastOnResult(state);
  return (
    <form action={action} className="space-y-5">
      <Field label="Имя на сайте" name="displayName" errors={state.fieldErrors?.displayName}>
        <Input id="displayName" name="displayName" defaultValue={displayName} maxLength={32} required />
      </Field>
      <Field label="О себе" name="bio" errors={state.fieldErrors?.bio} hint="До 400 символов. Отображается в публичном профиле.">
        <Textarea id="bio" name="bio" defaultValue={bio ?? ""} maxLength={400} />
      </Field>
      <Checkbox name="profilePublic" defaultChecked={profilePublic} label="Публичный профиль — другие игроки видят мои достижения и статистику" />
      <Checkbox name="allowMessages" defaultChecked={allowMessages} label="Разрешить личные сообщения от других игроков" />
      <SubmitButton>Сохранить</SubmitButton>
    </form>
  );
}

export function AvatarForm({ hasAvatar }: { hasAvatar: boolean }) {
  const [state, action] = useActionState(uploadAvatarAction, init);
  const [pending, start] = useTransition();
  const toast = useToast();
  useToastOnResult(state);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <form action={action} className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          name="avatar"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          required
          className="max-w-full text-sm text-ink-muted file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-ink hover:file:bg-white/15"
        />
        <SubmitButton size="sm" variant="secondary">
          Загрузить
        </SubmitButton>
      </form>
      {hasAvatar && (
        <Button size="sm" variant="ghost" loading={pending} onClick={() => start(async () => { const r = await removeAvatarAction(); toast(r.message ?? "Готово"); })}>
          Удалить аватар
        </Button>
      )}
    </div>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, init);
  const ref = useRef<HTMLFormElement>(null);
  useToastOnResult(state);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-5">
      <Field label="Текущий пароль" name="currentPassword" errors={state.fieldErrors?.currentPassword}>
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Новый пароль" name="password" errors={state.fieldErrors?.password}>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        <Field label="Повторите пароль" name="passwordConfirm" errors={state.fieldErrors?.passwordConfirm}>
          <Input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" required />
        </Field>
      </div>
      <SubmitButton>Изменить пароль</SubmitButton>
    </form>
  );
}

export function RevokeSessionButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => start(async () => { const r = await revokeSessionAction(id); toast(r.message ?? r.error ?? "", r.error ? "error" : "success"); })}>
      Завершить
    </Button>
  );
}

export function ResendVerificationButton() {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button size="sm" variant="outline" loading={pending} onClick={() => start(async () => { const r = await resendVerificationAction(); toast(r.message ?? r.error ?? "", r.error ? "error" : "success"); })}>
      Отправить письмо повторно
    </Button>
  );
}

export function MarkReadButton() {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => start(() => markNotificationsReadAction())}>
      Отметить прочитанными
    </Button>
  );
}

export function LinkCodeForm({ disabledReason }: { disabledReason?: string }) {
  const [state, action] = useActionState(createLinkCodeAction, init as ActionState & { code?: string; expiresAt?: string });
  const [copied, setCopied] = useState(false);
  if (state.ok && state.code) {
    const cmd = `/link ${state.code}`;
    return (
      <div className="space-y-5">
        <p className="text-sm text-ink-muted">Зайдите на сервер под указанным ником и выполните команду в чате:</p>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rift-500/40 bg-rift-500/10 px-5 py-4">
          <code className="font-mono text-xl tracking-widest text-ink sm:text-2xl">{cmd}</code>
          <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); }}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Скопировано" : "Копировать"}
          </Button>
        </div>
        <p className="text-xs text-ink-faint">
          Код одноразовый и действует до {new Date(state.expiresAt!).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}. Никому его не сообщайте. После подтверждения обновите страницу.
        </p>
        <form action={cancelLinkAction}>
          <SubmitButton variant="ghost" size="sm">
            Отменить запрос
          </SubmitButton>
        </form>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      {disabledReason && <FormAlert tone="info">{disabledReason}</FormAlert>}
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field label="Ник в Minecraft" name="nickname" errors={state.fieldErrors?.nickname} hint="Код будет действителен только для этого ника.">
        <Input id="nickname" name="nickname" maxLength={16} pattern="[A-Za-z0-9_]{3,16}" required disabled={!!disabledReason} autoComplete="off" />
      </Field>
      <SubmitButton disabled={!!disabledReason}>Получить код привязки</SubmitButton>
    </form>
  );
}

export function UnlinkButton() {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  if (!confirm)
    return (
      <Button variant="danger" size="sm" onClick={() => setConfirm(true)}>
        Отвязать аккаунт
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-danger">Статистика будет удалена. Продолжить?</span>
      <Button variant="danger" size="sm" loading={pending} onClick={() => start(async () => { const r = await unlinkMinecraftAction(); toast(r.message ?? r.error ?? "", r.error ? "error" : "success"); })}>
        Да, отвязать
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
        Отмена
      </Button>
    </div>
  );
}
