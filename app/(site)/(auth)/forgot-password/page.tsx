import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/layout/auth-card";
import { ForgotForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Восстановление пароля", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Восстановление пароля" description="Укажите email — мы отправим ссылку для установки нового пароля." footer={<Link href="/login" className="text-rift-300 hover:underline">Вернуться ко входу</Link>}>
      <ForgotForm />
    </AuthCard>
  );
}
