"use client";

import { AdminForm } from "@/components/admin/admin-form";
import { Field, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/types";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

export function RoleForm({ action, roles, current }: { action: Act; roles: { key: string; name: string }[]; current: string }) {
  return (
    <AdminForm action={action} className="flex flex-wrap items-end gap-3">
      {() => (
        <>
          <Field label="Роль" name="role" className="min-w-48 flex-1">
            <Select name="role" defaultValue={current}>
              {roles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
            </Select>
          </Field>
          <SubmitButton variant="secondary">Назначить</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}

export function BanForm({ action }: { action: Act }) {
  return (
    <AdminForm action={action} className="flex flex-wrap items-end gap-3">
      {() => (
        <>
          <Field label="Причина блокировки" name="reason" className="min-w-48 flex-1">
            <Input name="reason" maxLength={300} placeholder="Видна пользователю при входе" />
          </Field>
          <SubmitButton variant="danger">Заблокировать доступ</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}

export function SelectGrantForm({ action, name, options, label, button }: { action: Act; name: string; options: { id: string; label: string }[]; label: string; button: string }) {
  return (
    <AdminForm action={action} className="flex flex-wrap items-end gap-3">
      {() => (
        <>
          <Field label={label} name={name} className="min-w-48 flex-1">
            <Select name={name} defaultValue="">
              <option value="" disabled>Выберите…</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
          <SubmitButton variant="secondary">{button}</SubmitButton>
        </>
      )}
    </AdminForm>
  );
}
