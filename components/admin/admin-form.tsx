"use client";

import { useActionState, useEffect, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { ActionState } from "@/types";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

/** Обёртка формы админки: ошибки, уведомления, передача состояния дочерним полям. */
export function AdminForm({ action, children, className }: { action: Action; children: (state: ActionState) => ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, {});
  const toast = useToast();
  useEffect(() => {
    if (state.ok && state.message) toast(state.message);
  }, [state, toast]);
  return (
    <form action={formAction} className={className ?? "space-y-6"} noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      {state.fieldErrors && Object.keys(state.fieldErrors).length > 0 && !state.error && <FormAlert>Проверьте правильность заполнения полей.</FormAlert>}
      {children(state)}
    </form>
  );
}

/** Кнопка опасного действия с подтверждением. */
export function ConfirmActionButton({
  action,
  label,
  confirmText = "Вы уверены?",
  variant = "danger",
  redirectTo,
  size = "sm",
}: {
  action: () => Promise<ActionState | void>;
  label: string;
  confirmText?: string;
  variant?: "danger" | "secondary" | "ghost" | "outline" | "primary";
  redirectTo?: string;
  size?: "sm" | "md";
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      loading={pending}
      onClick={() => {
        if (!window.confirm(confirmText)) return;
        start(async () => {
          const r = await action();
          if (r && r.error) return toast(r.error, "error");
          if (r && r.message) toast(r.message);
          if (redirectTo) router.push(redirectTo);
          else router.refresh();
        });
      }}
    >
      {label}
    </Button>
  );
}

/** Кнопка простого действия без подтверждения. */
export function ActionButton({ action, label, variant = "secondary", size = "sm" }: { action: () => Promise<ActionState | void>; label: string; variant?: "danger" | "secondary" | "ghost" | "outline" | "primary"; size?: "sm" | "md" }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await action();
          if (r && r.error) toast(r.error, "error");
          else if (r && r.message) toast(r.message);
          router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
