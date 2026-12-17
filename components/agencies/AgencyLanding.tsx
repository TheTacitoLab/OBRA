import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Faq } from "../guide/Faq";
import { ScrollCue } from "../home/ScrollCue";
import { Arrow, ArrowLink, Button } from "../site/Button";
import { Container } from "../site/Container";
import { Editorial } from "../site/Editorial";
import { Section } from "../site/Section";
import {
  agencyTypes,
  budget,
  clientRelationship,
  hero,
  ideaToDelivery,
  legacyAnchors,
  madeForAgencies,
  occasion,
  photography,
  projectCta,
  questions,
  resources,
  selectedWork,
  whatWeMake,
} from "@/content/agencyLanding";
import { agencyEvents, agencyLinks } from "@/content/agencies";
import {
  rangesShowImages,
  resourceLayout,
  splitWork,
  WORK_LABELS,
  type LandingImage,
  type ResourceCard,
  type WorkItem,
} from "@/lib/agencyLanding";
import { longestLineEm, longestWordEm } from "@/lib/titleFit";

/**
 * The /agencies/ landing page, sections 01 to 12 of the agency brief, in
 * page order. Copy and photography slots are in content/agencyLanding.ts;
 * the rules for what may show are in lib/agencyLanding.ts.
 *
 * Every section stands complete without photographs. The image-led parts
 * (the photography band, range photographs, selected work) render nothing
 * until content/agencyLanding.ts supplies genuine, cleared images.
 *
 * `guide` says where the full agency guide is: on this page (#agency-guide,
 * the first release) or a published Insights article (once it has moved).
 * While it is on this page the legacy guide's addresses belong to it; once
 * it has moved, the useful ones are given to the matching parts here.
 */
export type GuideLocation = { onPage: true; href: string } | { onPage: false; href: string | null };

const two = (index: number) => String(index + 1).padStart(2, "0");

/** A legacy guide address, given to an element here only once the guide has left the page. */
const legacy = (guide: GuideLocation, id: string) => (guide.onPage ? undefined : id);

/**
 * A heading's set lines: "\n" in the copy breaks the line there (from md,
 * or always with `always`). A space is kept before each break, so the
 * words stay apart in the text that search engines and screen readers read.
 */
function Lines({ text, always = false }: { text: string; always?: boolean }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <>
              {" "}
              <br className={always ? undefined : "hidden md:block"} />
            </>
          )}
          {line}
        </Fragment>
      ))}
    </>
  );
}

/** A genuine photograph: real pixel size reserved, lazy below the hero. */
export function LandingFigure({
  image,
  sizes,
  className = "",
  label,
}: {
  image: LandingImage;
  sizes: string;
  className?: string;
  /** Shown before the caption, e.g. "Concept". */
  label?: string;
}) {
  return (
    <figure className={`landing-figure ${className}`}>
      {/* A plain img: the static export does not resize (see Figures.tsx). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        srcSet={image.srcSet}
        sizes={image.srcSet ? sizes : undefined}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        className="landing-figure__img"
      />
      {(label || image.caption) && (
        <figcaption className="type-meta mt-3 text-muted">
          {label && <span className="landing-figure__label">{label}</span>}
          {image.caption}
        </figcaption>
      )}
    </figure>
  );
}

/* 01 ------------------------------------------------------------------ */

export function AgencyHero({ guide }: { guide: GuideLocation }) {
  const { titleLines } = hero;
  const fit = {
    "--fit-line": longestLineEm(titleLines),
    "--fit-word": longestWordEm(titleLines.join(" ")),
  } as CSSProperties;
  return (
    <section data-tone="paper" className="bg-bg text-fg">
      {/* The frame the scroll cue pins itself to (ScrollCue.tsx). */}
      <Container data-hero-frame className="agency-hero hero-pad pb-12 lg:pb-16" style={fit}>
        <h1 className="agency-hero__title">
          {titleLines.map((line, index) => {
            const last = index === titleLines.length - 1;
            return (
              <span
                key={line}
                className="rise-line"
                style={{ "--d": `${index * 0.08}s` } as CSSProperties}
              >
                <span>{last ? line : `${line} `}</span>
              </span>
            );
          })}
        </h1>
        <div
          className="agency-hero__body fade-in mt-head pr-14 md:pr-0"
          style={{ "--d": "0.4s" } as CSSProperties}
        >
          <p className="type-lede agency-hero__lede">{hero.approved}</p>
          <div className="agency-hero__aside">
            <p className="type-body text-muted">{hero.support}</p>
            <div className="agency-hero__actions">
              <Button href={agencyLinks.start} track={agencyEvents.sendBrief} trackSection="hero">
                {hero.primary}
              </Button>
              <Button href={`#${whatWeMake.id}`} plain arrow="down" variant="outline">
                {hero.secondary}
              </Button>
            </div>
            {guide.href && (
              <p className="type-small">
                <ArrowLink
                  href={guide.href}
                  track={agencyEvents.resource}
                  trackSection="hero"
                  trackCategory="guide"
                >
                  {hero.guideLink}
                </ArrowLink>
              </p>
            )}
          </div>
        </div>
      </Container>
      <ScrollCue next="#made-for-agencies h2" />
    </section>
  );
}

/* 02 ------------------------------------------------------------------ */

/** One genuine photograph under the hero; nothing at all until there is one. */
export function PhotographyBand() {
  if (!photography) return null;
  return (
    <Section tone="paper" size="compact" rounded>
      <LandingFigure image={photography} sizes="(min-width: 140rem) 136rem, 100vw" />
    </Section>
  );
}

/* 03-05 ---------------------------------------------------------------- */

/** One paragraph opposite a title: the banners' copy. */
function BannerCopy({ children, side }: { children: ReactNode; side: "left" | "right" }) {
  return (
    <div data-reveal-group={side}>
      <p className="type-lede agency-banner__copy">{children}</p>
    </div>
  );
}

export function AgencyBanners({ guide }: { guide: GuideLocation }) {
  return (
    <>
      <Section id="made-for-agencies" tone="lilac-soft" size="large" rounded className="scroll-mt-12">
        <Editorial
          align="start"
          heading={
            <h2 id={legacy(guide, legacyAnchors.madeForAgencies)} className="type-display scroll-mt-28">
              <Lines text={madeForAgencies.title} />
            </h2>
          }
          aside={<BannerCopy side="right">{madeForAgencies.copy}</BannerCopy>}
        />
      </Section>

      <Section tone="navy" size="large" rounded>
        <Editorial
          reverse
          wide
          headingAlign="right"
          mobileAlignRight
          align="start"
          heading={
            <h2 id={legacy(guide, legacyAnchors.budget)} className="type-display scroll-mt-28">
              <Lines text={budget.title} />
            </h2>
          }
          aside={<BannerCopy side="left">{budget.copy}</BannerCopy>}
        />
      </Section>

      <Section tone="paper" size="large" rounded>
        <Editorial
          align="start"
          stackMd
          heading={
            <h2 id={legacy(guide, legacyAnchors.clientRelationship)} className="type-display scroll-mt-28">
              <Lines text={clientRelationship.title} always />
            </h2>
          }
          aside={<BannerCopy side="right">{clientRelationship.approved}</BannerCopy>}
        />
      </Section>
    </>
  );
}

/* 06 ------------------------------------------------------------------ */

export function AgencyTypes() {
  return (
    <Section tone="navy-soft" size="large" rounded>
      <Editorial
        stackMd
        heading={<h2 className="type-display">{agencyTypes.title}</h2>}
        aside={<p className="type-lede">{agencyTypes.copy}</p>}
      />
      <ul className="agency-types mt-section-sm" data-reveal-group="up">
        {agencyTypes.items.map((item) => (
          <li key={item.key} className="agency-types__row">
            <h3 className="agency-types__name">{item.name}</h3>
            <p className="type-body agency-types__copy text-muted">{item.copy}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* 07 ------------------------------------------------------------------ */

export function WhatWeMake() {
  const { ranges, invitation } = whatWeMake;
  const showImages = rangesShowImages(ranges);
  return (
    <Section id={whatWeMake.id} tone="navy" size="large" rounded className="scroll-mt-12">
      <Editorial
        heading={<h2 className="type-display">{whatWeMake.title}</h2>}
        aside={<p className="type-lede">{whatWeMake.copy}</p>}
      />
      <ul className="ranges mt-section-sm" data-images={showImages ? "" : undefined}>
        {ranges.map((range, index) => (
          <li key={range.key} className="range">
            {showImages && range.image && (
              <LandingFigure
                image={range.image}
                className="range__figure"
                sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 90vw"
              />
            )}
            <p className="range__num" aria-hidden="true">
              {two(index)}
            </p>
            <h3 className="range__title">{range.title}</h3>
            <p className="type-body range__caption text-muted">{range.caption}</p>
            {range.links.length > 0 && (
              <ul className="range__links">
                {range.links.map((link) => (
                  <li key={link.href + link.label}>
                    <ArrowLink
                      href={link.href}
                      track={agencyEvents.product}
                      trackSection="what_we_make"
                      trackCategory={link.product}
                    >
                      {link.label}
                    </ArrowLink>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        <li className="range range--invite">
          <h3 className="range__title">{invitation.title}</h3>
          <p className="type-body range__caption text-muted">{invitation.copy}</p>
          <ul className="range__links">
            <li>
              <ArrowLink
                href={agencyLinks.start}
                track={agencyEvents.sendBrief}
                trackSection="what_we_make"
              >
                {invitation.action}
              </ArrowLink>
            </li>
          </ul>
        </li>
      </ul>
    </Section>
  );
}

/* 08 ------------------------------------------------------------------ */

export function MadeForTheOccasion() {
  return (
    <Section tone="paper" size="large" rounded>
      <Editorial
        stackMd
        heading={<h2 className="type-display">{occasion.title}</h2>}
        aside={
          <div className="flex flex-col gap-body" data-reveal-group="right">
            <p className="type-lede">{occasion.copy}</p>
            {occasion.links.length > 0 && (
              <ul className="flex flex-col gap-3">
                {occasion.links.map((link) => (
                  <li key={link.href}>
                    <ArrowLink href={link.href}>{link.label}</ArrowLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
      />
      {occasion.image && (
        <LandingFigure
          image={occasion.image}
          className="mt-section-sm"
          sizes="(min-width: 140rem) 136rem, 100vw"
        />
      )}
    </Section>
  );
}

/* 09 ------------------------------------------------------------------ */

function WorkCard({ item, heading: Heading }: { item: WorkItem; heading: "h3" | "h4" }) {
  return (
    <li className="work">
      <LandingFigure
        image={item.image}
        label={WORK_LABELS[item.kind]}
        sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 90vw"
      />
      <Heading className="range__title mt-5">{item.title}</Heading>
      <dl className="work__facts">
        <div>
          <dt>The brief</dt>
          <dd>{item.brief}</dd>
        </div>
        <div>
          <dt>The production decision</dt>
          <dd>{item.decision}</dd>
        </div>
        {item.outcome && (
          <div>
            <dt>The outcome</dt>
            <dd>{item.outcome}</dd>
          </div>
        )}
      </dl>
    </li>
  );
}

/**
 * Up to three commissioned examples, then studio concepts and development
 * work, labelled and kept apart. Hidden entirely while there is nothing
 * approved to show.
 */
export function SelectedWork() {
  const { commissioned, studio } = splitWork(selectedWork.items);
  if (commissioned.length === 0 && studio.length === 0) return null;
  const title = commissioned.length > 0 ? selectedWork.title : selectedWork.studioTitle;
  return (
    <Section id="selected-work" tone="navy-soft" size="large" rounded>
      <h2 className="type-display">{title}</h2>
      {commissioned.length > 0 && (
        <ul className="work-grid mt-section-sm" aria-label={WORK_LABELS.commissioned}>
          {commissioned.map((item) => (
            <WorkCard key={item.id} item={item} heading="h3" />
          ))}
        </ul>
      )}
      {studio.length > 0 &&
        (commissioned.length > 0 ? (
          <section aria-labelledby="studio-work-title" className="work-studio mt-section-sm">
            <h3 id="studio-work-title" className="type-title">
              {selectedWork.studioTitle}
            </h3>
            <ul className="work-grid mt-head">
              {studio.map((item) => (
                <WorkCard key={item.id} item={item} heading="h4" />
              ))}
            </ul>
          </section>
        ) : (
          <ul className="work-grid mt-section-sm">
            {studio.map((item) => (
              <WorkCard key={item.id} item={item} heading="h3" />
            ))}
          </ul>
        ))}
    </Section>
  );
}

/* 09A ----------------------------------------------------------------- */

export function IdeaToDelivery({ guide }: { guide: GuideLocation }) {
  const d = ideaToDelivery;
  return (
    <Section id={d.id} tone="lilac-soft" size="large" rounded className="scroll-mt-12">
      <Editorial
        stackMd
        heading={<h2 className="type-display">{d.title}</h2>}
        aside={<p className="type-lede">{d.copy}</p>}
      />

      <div className="decide mt-section-sm">
        <section aria-labelledby="routes-title" className="decide__block">
          <h3 id="routes-title" className="decide__title">
            {d.routesTitle}
          </h3>
          <ol className="routes">
            {d.routes.map((route, index) => (
              <li key={route.key} className="route">
                <p className="range__num" aria-hidden="true">
                  {two(index)}
                </p>
                <h4 className="range__title">{route.name}</h4>
                <p className="type-body">{route.what}</p>
                <dl className="route__facts">
                  <div>
                    <dt>Makes sense when</dt>
                    <dd>{route.when}</dd>
                  </div>
                  <div>
                    <dt>Limited by</dt>
                    <dd>{route.limit}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby={legacy(guide, legacyAnchors.process) ?? "process-title"} className="decide__block">
          <h3 id={legacy(guide, legacyAnchors.process) ?? "process-title"} className="decide__title scroll-mt-28">
            {d.processTitle}
          </h3>
          <ol className="process">
            {d.process.map((step, index) => (
              <li key={step.title} className="process__step">
                <span className="process__num" aria-hidden="true">
                  {two(index)}
                </span>
                <h4 className="process__title">{step.title}</h4>
                <p className="type-body text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <ul className="decide__links">
            <li>
              <ArrowLink href={d.servicesLink.href}>{d.servicesLink.label}</ArrowLink>
            </li>
            <li>
              <ArrowLink href={d.whiteLabelLink.href}>{d.whiteLabelLink.label}</ArrowLink>
            </li>
          </ul>
        </section>

        <section aria-labelledby="answers-title" className="decide__block">
          <h3 id="answers-title" className="decide__title">
            {d.answersTitle}
          </h3>
          <ul className="answers">
            {d.answers.map((item) => {
              const more = guide.onPage ? `#${item.guideChapter}` : guide.href;
              return (
                <li key={item.key} className="answer">
                  <h4 id={legacy(guide, item.legacyId)} className="process__title scroll-mt-28">
                    {item.question}
                  </h4>
                  <p className="type-body text-muted">{item.answer}</p>
                  {more && (
                    <p className="type-small mt-3">
                      <ArrowLink
                        href={more}
                        track={agencyEvents.resource}
                        trackSection="idea_to_delivery"
                        trackCategory={item.key}
                      >
                        More in the agency guide
                      </ArrowLink>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Section>
  );
}

/* 10 ------------------------------------------------------------------ */

export function ProjectCta({ guide }: { guide: GuideLocation }) {
  return (
    <Section id={projectCta.id} tone="lilac" size="large" rounded className="scroll-mt-12">
      <Editorial
        stackMd
        heading={
          <h2 id={legacy(guide, legacyAnchors.brief)} className="type-display scroll-mt-28">
            <Lines text={projectCta.title} />
          </h2>
        }
        aside={
          <div className="flex flex-col gap-body">
            <p className="type-lede">{projectCta.copy}</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button href={agencyLinks.start} track={agencyEvents.sendBrief} trackSection="project_cta">
                {projectCta.action}
              </Button>
            </div>
            <p className="type-small text-muted">
              Prefer email?{" "}
              <a
                href={`mailto:${projectCta.email}`}
                className="-my-3 inline-flex min-h-11 items-center text-fg"
              >
                <span className="u-wipe u-static">{projectCta.email}</span>
              </a>
            </p>
          </div>
        }
      />
    </Section>
  );
}

/* 11 ------------------------------------------------------------------ */

function ResourceLink({ card, featured = false }: { card: ResourceCard; featured?: boolean }) {
  return (
    <a
      href={card.href}
      className={`resource group ${featured ? "resource--single" : ""}`}
      data-track={agencyEvents.resource}
      data-track-section="agency_resources"
      data-track-category={card.key}
    >
      <h3 className={featured ? "type-headline" : "type-title"}>
        <span className="u-wipe u-lime">{card.title}</span>
      </h3>
      {card.description && <p className="type-body mt-3 max-w-[52ch] text-muted">{card.description}</p>}
      <span className="link-arrow resource__action">
        <span className="u-wipe u-accent">{card.action}</span>
        <Arrow direction={card.onPage ? "down" : "right"} />
      </span>
    </a>
  );
}

/**
 * Up to six curated resources, resolved at build time. None: the row is
 * not there. One: a single editorial link. Two: two columns. Three to six:
 * up to three columns. Stacked on phones.
 */
export function AgencyResources({ cards, guide }: { cards: ResourceCard[]; guide: GuideLocation }) {
  const layout = resourceLayout(cards.length);
  if (layout === "none") return null;
  // Once the guide has moved, its old address arrives at its card here.
  const guideCard = !guide.onPage ? cards.find((card) => card.key === "guide") : undefined;
  return (
    <Section id={resources.id} tone="navy-soft" size="default" rounded className="scroll-mt-12">
      <Editorial
        stackMd
        heading={<h2 className="type-display">{resources.title}</h2>}
        aside={<p className="type-lede">{resources.hasDownloads ? resources.copyWithDownloads : resources.copy}</p>}
      />
      {layout === "single" ? (
        <div className="resources resources--single mt-head scroll-mt-28" id={guideCard ? legacyAnchors.guide : undefined}>
          <ResourceLink card={cards[0]} featured />
        </div>
      ) : (
        <ul className={`resources resources--${layout} mt-head`}>
          {cards.map((card) => (
            <li key={card.key} id={card === guideCard ? legacyAnchors.guide : undefined} className="scroll-mt-28">
              <ResourceLink card={card} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* 12 ------------------------------------------------------------------ */

/**
 * Questions agencies ask: only once the legacy guide has left the page
 * (until then its FAQ is the page's one set of questions). Answers are in
 * the HTML as native disclosures (Faq.tsx).
 */
export function AgencyQuestions() {
  return (
    <Section id={questions.id} tone="paper" size="large" rounded className="scroll-mt-12">
      <div className="grid gap-y-head lg:grid-cols-12 lg:gap-x-12">
        <div className="lg:col-span-4">
          <h2 className="type-display-sm">{questions.title}</h2>
          <p className="type-body mt-5 text-muted">{questions.copy}</p>
        </div>
        <div className="lg:col-span-8">
          <Faq items={questions.items} />
        </div>
      </div>
    </Section>
  );
}
