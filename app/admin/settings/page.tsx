import { requirePermission } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { AdminHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/features/admin/settings/form";
import { saveSettingsAction } from "@/features/admin/settings/actions";

export const metadata = { title: "Настройки" };

export default async function AdminSettingsPage() {
  await requirePermission("settings.manage");
  const s = await getSettings();
  return (
    <>
      <AdminHeader title="Настройки проекта" description="Изменения применяются на сайте сразу после сохранения." />
      <SettingsForm action={saveSettingsAction} s={s} />
    </>
  );
}
