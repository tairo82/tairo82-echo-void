"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field, FormAlert, Input, Checkbox } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/types";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, verifyEmailAction } from "./actions";

const initial: ActionState = {};

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-12" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-ink-faint hover:text-ink" aria-label={show ? "Скрыть пароль" : "Показать пароль"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const err = (s: ActionState, k: string) => s.fieldErrors?.[k];
const aria = (s: ActionState, k: string) => (err(s, k)?.length ? { "aria-invalid": true as const, "aria-describedby": `${k}-error` } : {});

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="next" value={next ?? "/account"} />
      <Field label="Email" name="email" errors={err(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} {...aria(state, "email")} />
      </Field>
      <Field label="Пароль" name="password" errors={err(state, "password")}>
        <PasswordInput id="password" name="password" autoComplete="current-password" required {...aria(state, "password")} />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-rift-300 hover:underline">
          Забыли пароль?
        </Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Входим…">
        Войти
      </SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field label="Email" name="email" errors={err(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} {...aria(state, "email")} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Имя на сайте" name="displayName" errors={err(state, "displayName")} hint="Видно другим игрокам">
          <Input id="displayName" name="displayName" autoComplete="nickname" maxLength={32} required defaultValue={state.values?.displayName} {...aria(state, "displayName")} />
        </Field>
        <Field label="Адрес профиля" name="handle" errors={err(state, "handle")} hint="/players/ваш_адрес">
          <Input id="handle" name="handle" maxLength={24} pattern="[a-zA-Z0-9_]+" required defaultValue={state.values?.handle} {...aria(state, "handle")} />
        </Field>
      </div>
      <Field label="Пароль" name="password" errors={err(state, "password")} hint="Минимум 10 символов, буквы и цифры">
        <PasswordInput id="password" name="password" autoComplete="new-password" required {...aria(state, "password")} />
      </Field>
      <Field label="Повторите пароль" name="passwordConfirm" errors={err(state, "passwordConfirm")}>
        <PasswordInput id="passwordConfirm" name="passwordConfirm" autoComplete="new-password" required {...aria(state, "passwordConfirm")} />
      </Field>
      <div>
        <Checkbox
          name="acceptTerms"
          label={
            <>
              Я принимаю <Link href="/docs/terms" className="text-rift-300 underline" target="_blank">пользовательское соглашение</Link>, <Link href="/docs/server-rules" className="text-rift-300 underline" target="_blank">правила</Link> и <Link href="/docs/privacy" className="text-rift-300 underline" target="_blank">политику конфиденциальности</Link>
            </>
          }
        />
        {err(state, "acceptTerms") && <p className="mt-1.5 text-sm text-danger">{err(state, "acceptTerms")![0]}</p>}
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Создаём аккаунт…">
        Создать аккаунт
      </SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, initial);
  if (state.ok) return <FormAlert tone="success">{state.message}</FormAlert>;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <Field label="Email" name="email" errors={err(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} {...aria(state, "email")} />
      </Field>
      <SubmitButton className="w-full" size="lg">
        Отправить ссылку
      </SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, initial);
  if (state.ok)
    return (
      <div className="space-y-5">
        <FormAlert tone="success">{state.message}</FormAlert>
        <Link href="/login" className="block text-center text-rift-300 hover:underline">
          Перейти ко входу
        </Link>
      </div>
    );
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <Field label="Новый пароль" name="password" errors={err(state, "password")} hint="Минимум 10 символов, буквы и цифры">
        <PasswordInput id="password" name="password" autoComplete="new-password" required />
      </Field>
      <Field label="Повторите пароль" name="passwordConfirm" errors={err(state, "passwordConfirm")}>
        <PasswordInput id="passwordConfirm" name="passwordConfirm" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="w-full" size="lg">
        Сохранить пароль
      </SubmitButton>
    </form>
  );
}

export function VerifyEmailForm({ token }: { token: string }) {
  const [state, action] = useActionState(verifyEmailAction, initial);
  if (state.ok)
    return (
      <div className="space-y-5">
        <FormAlert tone="success">{state.message}</FormAlert>
        <Link href="/account" className="block text-center text-rift-300 hover:underline">
          В личный кабинет
        </Link>
      </div>
    );
  return (
    <form action={action} className="space-y-5">
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="w-full" size="lg">
        Подтвердить email
      </SubmitButton>
    </form>
  );
}
