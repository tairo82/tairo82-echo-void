import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/layout/auth-card";
import { FormAlert } from "@/components/ui/form";
import { ResetForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Новый пароль", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Новый пароль" footer={<Link href="/login" className="text-rift-300 hover:underline">Ко входу</Link>}>
      {token ? <ResetForm token={token} /> : <FormAlert>Ссылка недействительна. Запросите восстановление пароля заново.</FormAlert>}
    </AuthCard>
  );
}
