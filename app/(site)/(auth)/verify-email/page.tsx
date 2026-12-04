import type { Metadata } from "next";
import { AuthCard } from "@/components/layout/auth-card";
import { FormAlert } from "@/components/ui/form";
import { VerifyEmailForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Подтверждение email", robots: { index: false } };

/** Подтверждение выполняется POST-запросом по кнопке: почтовые сканеры, открывающие ссылки, не «съедят» токен. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Подтверждение email" description="Нажмите кнопку, чтобы подтвердить адрес электронной почты.">
      {token ? <VerifyEmailForm token={token} /> : <FormAlert>Ссылка недействительна.</FormAlert>}
    </AuthCard>
  );
}
