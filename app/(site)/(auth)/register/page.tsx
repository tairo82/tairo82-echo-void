import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { AuthCard } from "@/components/layout/auth-card";
import { FormAlert } from "@/components/ui/form";
import { RegisterForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Регистрация", description: "Создайте аккаунт «Эхо Пустоты», чтобы отслеживать достижения и сюжетный прогресс." };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/account");
  const settings = await getSettings();
  return (
    <AuthCard
      title="Новый путник"
      description="Аккаунт хранит ваши достижения, статистику и сюжетный прогресс."
      footer={
        <>
          Уже есть аккаунт? <Link href="/login" className="font-semibold text-rift-300 hover:underline">Войти</Link>
        </>
      }
    >
      {settings.registrationOpen ? <RegisterForm /> : <FormAlert tone="info">Регистрация временно закрыта. Следите за новостями.</FormAlert>}
    </AuthCard>
  );
}
