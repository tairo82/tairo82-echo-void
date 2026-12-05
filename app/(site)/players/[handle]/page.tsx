import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EyeOff, MessageSquare } from "lucide-react";
import { getCurrentUser, can } from "@/lib/auth/session";
import { getProfileData } from "@/features/players/queries";
import { ProfileAchievements, ProfileHeader, ProfileStats, ProfileStory } from "@/features/profile/profile-view";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const p = await getProfileData({ handle: handle.toLowerCase() });
  if (!p) return { title: "Игрок не найден" };
  return pageMetadata({ title: `${p.displayName} — профиль игрока`, description: `Профиль игрока ${p.displayName}: достижения, статистика и сюжетный прогресс.`, path: `/players/${p.handle}`, noindex: !p.profilePublic });
}

export default async function PlayerProfilePage({ params }: Props) {
  const { handle } = await params;
  const [viewer, p] = await Promise.all([getCurrentUser(), getProfileData({ handle: handle.toLowerCase() })]);
  if (!p) notFound();
  const isSelf = viewer?.id === p.id;
  const canSeePrivate = isSelf || can(viewer, "users.view");

  return (
    <>
      <ProfileHeader p={p}>
        {isSelf ? (
          <ButtonLink href="/account/settings" variant="secondary" size="sm">
            Редактировать профиль
          </ButtonLink>
        ) : (
          <ButtonLink href={viewer ? `/account/messages/to/${p.handle}` : `/login?next=${encodeURIComponent(`/account/messages/to/${p.handle}`)}`} size="sm">
            <MessageSquare className="size-4" /> Написать
          </ButtonLink>
        )}
      </ProfileHeader>
      <div className="container-void space-y-14 py-12 sm:py-16">
        {!p.profilePublic && !canSeePrivate ? (
          <EmptyState icon={<EyeOff className="size-6" />} title="Профиль скрыт" description="Игрок ограничил доступ к своему профилю." />
        ) : (
          <>
            {!p.profilePublic && <p className="rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">Профиль скрыт от других пользователей. Вы видите его, потому что {isSelf ? "это ваш профиль" : "у вас есть права модерации"}.</p>}
            <ProfileAchievements p={p} />
            <ProfileStats p={p} />
            <ProfileStory p={p} />
          </>
        )}
      </div>
    </>
  );
}
