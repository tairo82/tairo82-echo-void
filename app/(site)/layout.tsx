import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Snowfall } from "@/components/festive/snowfall";
import { getSettings } from "@/lib/settings";
import { festiveActive } from "@/lib/festive";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <>
      <SiteHeader />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter />
      {festiveActive(settings.festiveMode) && <Snowfall />}
    </>
  );
}
