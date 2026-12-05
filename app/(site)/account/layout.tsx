import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getProfileData } from "@/features/players/queries";
import { ProfileHeader } from "@/features/profile/profile-view";
import { AccountNav } from "@/features/account/account-nav";
import { countUnread } from "@/features/messages/service";
import { logoutAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Личный кабинет", robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  const [p, unread] = await Promise.all([getProfileData({ id: user.id }, true), countUnread(user.id)]);
  if (!p) return null;
  return (
    <>
      <ProfileHeader p={p}>
        <form action={logoutAction}>
          <Button variant="secondary" size="sm" type="submit">
            Выйти
          </Button>
        </form>
      </ProfileHeader>
      <div className="sticky top-16 z-30 border-b border-line bg-void-950/85 backdrop-blur-xl sm:top-18">
        <div className="container-void py-2">
          <AccountNav handle={p.handle} unread={unread} />
        </div>
      </div>
      <div className="container-void py-10 sm:py-14">{children}</div>
    </>
  );
}
