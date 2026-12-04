import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthCard } from "@/components/layout/auth-card";
import { FormAlert } from "@/components/ui/form";
import { LoginForm } from "@/features/auth/forms";
import { safeNextPath } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; loggedOut?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthCard
      title="С возвращением, путник"
      description="Войдите, чтобы продолжить историю."
      footer={
        <>
          Нет аккаунта? <Link href="/register" className="font-semibold text-rift-300 hover:underline">Зарегистрироваться</Link>
        </>
      }
    >
      {sp.loggedOut === "all" && (
        <div className="mb-5">
          <FormAlert tone="info">Вы вышли на всех устройствах.</FormAlert>
        </div>
      )}
      <LoginForm next={next} />
    </AuthCard>
  );
}
