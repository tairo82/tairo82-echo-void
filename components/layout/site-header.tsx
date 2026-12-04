import { getCurrentUser, can } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { NavBar } from "./nav-bar";

export async function SiteHeader() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  return (
    <NavBar
      projectName={settings.projectName}
      logoUrl={settings.logoUrl}
      user={user ? { displayName: user.displayName, handle: user.handle, avatarUrl: user.avatarUrl, isStaff: can(user, "admin.access") } : null}
    />
  );
}
