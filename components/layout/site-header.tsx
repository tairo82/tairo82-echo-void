import { getCurrentUser, can } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { NavBar } from "./nav-bar";
import { countUnread } from "@/features/messages/service";
import { logger } from "@/lib/logger";
import { festiveActive } from "@/lib/festive";

export async function SiteHeader() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const unread = user ? await countUnread(user.id).catch((e) => {
        logger.error("dm.unread_failed", { error: String(e) });
        return 0;
      }) : 0;
  return (
    <NavBar
      projectName={settings.projectName}
      logoUrl={settings.logoUrl}
      festive={festiveActive(settings.festiveMode)}
      user={user ? { displayName: user.displayName, handle: user.handle, avatarUrl: user.avatarUrl, isStaff: can(user, "admin.access"), unread } : null}
    />
  );
}
