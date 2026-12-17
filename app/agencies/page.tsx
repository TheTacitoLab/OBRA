import type { Metadata } from "next";
import { AgencyCta } from "@/components/agencies/AgencyCta";
import { AgencyGuide } from "@/components/agencies/AgencyGuide";
import {
  AgencyBanners,
  AgencyHero,
  AgencyQuestions,
  AgencyResources,
  AgencyTypes,
  IdeaToDelivery,
  MadeForTheOccasion,
  PhotographyBand,
  ProjectCta,
  SelectedWork,
  WhatWeMake,
  type GuideLocation,
} from "@/components/agencies/AgencyLanding";
import { JsonLd } from "@/components/site/JsonLd";
import { Reveal } from "@/components/site/Reveal";
import {
  hero,
  keepLegacyGuideOnPage,
  occasion,
  photography,
  resources,
  selectedWork,
  whatWeMake,
} from "@/content/agencyLanding";
import { agencyGuide, agencyPage } from "@/content/agencies";
import {
  legacyGuideOnPage,
  mediaProblems,
  publishedFor,
  resolveResources,
} from "@/lib/agencyLanding";
import { library } from "@/lib/insights/source";
import { pageMetadata } from "@/lib/metadata";
import { buildPageSchema, serviceNode } from "@/lib/schema/organization";

export const metadata: Metadata = pageMetadata({
  title: agencyPage.title,
  absolute: true,
  description: agencyPage.description,
  path: agencyPage.path,
  ogTitle: agencyPage.ogTitle,
});

/** Read once at build time: what may show, and where the guide is. */
function plan() {
  const problems = mediaProblems({
    photography,
    ranges: whatWeMake.ranges,
    occasion: occasion.image,
    work: selectedWork.items,
  });
  if (problems.length) {
    throw new Error(`/agencies/ photography or proof is not ready:\n- ${problems.join("\n- ")}`);
  }

  const insights = library();
  const guidePosition = resources.positions.find((position) => position.key === "guide");
  const standalone = guidePosition ? publishedFor(guidePosition, insights) : null;
  const onPage = legacyGuideOnPage(keepLegacyGuideOnPage, standalone);
  if (onPage && standalone) {
    // Two public full copies until the coordinated release removes this one.
    console.warn(
      `agencies: the standalone guide is published at ${standalone.path} while the full guide is still on /agencies/. Set keepLegacyGuideOnPage to false in the same release.`,
    );
  }
  const guide: GuideLocation = onPage
    ? { onPage: true, href: `#${agencyGuide.id}` }
    : { onPage: false, href: standalone?.path ?? null };

  const cards = resolveResources(
    resources.positions,
    insights,
    onPage
      ? {
          key: "guide",
          title: agencyGuide.title,
          description: agencyGuide.standfirst,
          href: `#${agencyGuide.id}`,
          action: guidePosition?.action ?? "Read the guide",
        }
      : null,
  );
  // Articles already in Agency Resources (and the standalone guide, if it
  // is published while the full guide is still here) stay out of the
  // guide's further reading.
  const shown = [...cards.map((card) => card.href), ...(standalone ? [standalone.path] : [])];
  return { guide, cards, shown };
}

/**
 * /agencies/: the site's commercial page for agency buyers. The landing
 * page first (sections 01-11 of the agency brief: the hero and its two
 * actions, three banners, who we work with, what we make, occasions,
 * selected work, from idea to delivery, the project call to action and the
 * agency resources). While the full guide is still on this page it follows
 * the resources (#agency-guide) and its FAQ is the page's one set of
 * questions; once it has moved to Insights, Questions agencies ask takes
 * its place. Then the closing invitation. Everything is in the HTML.
 */
export default function AgenciesPage() {
  const { guide, cards, shown } = plan();
  return (
    <>
      <JsonLd
        data={buildPageSchema({
          path: agencyPage.path,
          title: agencyPage.ogTitle,
          description: agencyPage.description,
          crumbs: agencyPage.crumbs,
          modified: agencyPage.modified,
          mainEntity: serviceNode({
            path: agencyPage.path,
            name: "Custom merchandise for agencies",
            serviceType: "White-label merchandise design and manufacturing",
            description: hero.approved,
            audience:
              "Creative and advertising, experiential and brand activation, sports marketing and sponsorship, PR and communications, and event production agencies",
          }),
        })}
      />
      <Reveal />

      <article>
        <AgencyHero guide={guide} />
        <PhotographyBand />
        <AgencyBanners guide={guide} />
        <AgencyTypes />
        <WhatWeMake />
        <MadeForTheOccasion />
        <SelectedWork />
        <IdeaToDelivery guide={guide} />
        <ProjectCta guide={guide} />
        <AgencyResources cards={cards} guide={guide} />
        {guide.onPage ? (
          <AgencyGuide exclude={shown} />
        ) : (
          <AgencyQuestions />
        )}
      </article>

      <AgencyCta />
    </>
  );
}
