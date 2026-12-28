import { db } from "@/lib/db";
import { getSettings, serverAddressLabel } from "@/lib/settings";
import { festiveActive } from "@/lib/festive";
import { communityLink, launchText } from "@/lib/launch";
import { getLatestNews } from "@/features/news/queries";
import { getCurrentSeason } from "@/features/seasons/queries";
import { getProjectStats } from "@/features/stats/queries";
import { getDiscordMemberCounts } from "@/lib/integrations/discord";
import { Hero } from "@/features/home/hero";
import {
  AboutSection,
  CurrentSeasonSection,
  DiscordSection,
  FaqSection,
  FeaturesSection,
  FinalCtaSection,
  LatestNewsSection,
  StatsSection,
  StorySection,
  WhySection,
} from "@/features/home/sections";
import { SITE_DESCRIPTION, siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  const [news, season, stats, faq, prologue, discord] = await Promise.all([
    getLatestNews(3),
    getCurrentSeason(),
    getProjectStats(),
    db.faqItem.findMany({ where: { published: true, showOnHome: true }, orderBy: { sortOrder: "asc" }, take: 8 }),
    db.loreArticle.findFirst({ where: { published: true, unlockFlagId: null, category: "WORLD_HISTORY" }, orderBy: { sortOrder: "asc" }, select: { summary: true } }),
    getDiscordMemberCounts(settings.discordUrl),
  ]);
  const address = serverAddressLabel(settings);
  const prelaunch = settings.serverLaunched ? null : { text: launchText(settings), community: communityLink(settings), at: settings.launchDate?.toISOString() ?? null };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings.projectName,
    url: siteUrl(),
    description: SITE_DESCRIPTION,
    inLanguage: "ru-RU",
    potentialAction: { "@type": "SearchAction", target: `${siteUrl()}/news?q={query}`, "query-input": "required name=query" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero
        title={settings.projectName}
        tagline={settings.tagline.replace(/^«|»$/g, "")}
        address={prelaunch ? "" : address}
        version={settings.minecraftVersion}
        heroImage={settings.heroImageUrl || "/images/hero-void.svg"}
        festiveGreeting={festiveActive(settings.festiveMode) ? settings.festiveGreeting : null}
        prelaunch={prelaunch}
      />
      <AboutSection />
      <WhySection />
      <FeaturesSection />
      <CurrentSeasonSection season={season} launchText={prelaunch?.text ?? null} />
      <LatestNewsSection news={news} />
      <StorySection prologue={prologue?.summary ?? null} />
      <StatsSection stats={stats} />
      <DiscordSection url={settings.discordUrl} members={discord} />
      <FaqSection items={faq} />
      <FinalCtaSection address={address} prelaunch={prelaunch} />
    </>
  );
}
