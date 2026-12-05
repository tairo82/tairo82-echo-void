import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { GROUP_MAX_MEMBERS } from "@/features/messages/service";
import { NewGroupForm } from "@/features/messages/new-group-form";

export const metadata: Metadata = { title: "Новая группа" };

export default async function NewGroupPage() {
  await requireUser("/account/messages/new");
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/account/messages" className="grid size-9 place-items-center rounded-lg border border-line-strong text-ink-muted hover:text-ink" aria-label="Ко всем диалогам">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h2 className="font-display text-2xl text-ink">Новая группа</h2>
          <p className="mt-0.5 text-sm text-ink-muted">Общий чат для нескольких игроков — до {GROUP_MAX_MEMBERS} участников.</p>
        </div>
      </div>
      <NewGroupForm maxInvites={GROUP_MAX_MEMBERS - 1} />
    </div>
  );
}
