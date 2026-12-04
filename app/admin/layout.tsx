import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = { title: { default: "Панель администрации", template: "%s — Админ — Эхо Пустоты" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermission("admin.access");
  return (
    <div className="min-h-screen bg-void-950">
      <AdminNav permissions={[...user.permissions]} user={{ displayName: user.displayName, role: user.role.name }} />
      <main id="main" className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">{children}</div>
      </main>
    </div>
  );
}
