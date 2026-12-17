import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Faq } from "../guide/Faq";
import { ScrollCue } from "../home/ScrollCue";
import { Arrow, ArrowLink, Button, trackingAttributes } from "../site/Button";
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
        <figcaption className="landing-figure__caption type-meta text-muted">
          {label && <span className="chip chip--label">{label}</span>}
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

/** The cards' colours, in order: the brand's surfaces, light and dark in turn. */
const CARD_TONES = ["navy", "lime", "paper", "lilac", "lime-soft"] as const;

/**
 * Five colour cards that stack as the page scrolls, each pinning a strip
 * lower than the one before, the way the homepage's sheets slide over each
 * other, and that leave together once the last has landed (`--i` and `--n`
 * drive both in globals.css). The names take the collage labels' voice.
 * Nothing in a card is a link, so a covered card never hides anything to
 * focus.
 */
export function AgencyTypes() {
  return (
    <Section tone="lilac-soft" size="large" rounded>
      <Editorial
        stackMd
        heading={<h2 className="type-display">{agencyTypes.title}</h2>}
        aside={<p className="type-lede">{agencyTypes.copy}</p>}
      />
      <ul
        className="card-stack mt-section-sm"
        style={{ "--n": agencyTypes.items.length } as CSSProperties}
      >
        {agencyTypes.items.map((item, index) => (
          <li
            key={item.key}
            data-tone={CARD_TONES[index % CARD_TONES.length]}
            className="stack-card"
            style={{ "--i": index } as CSSProperties}
          >
            <h3 className="stack-card__name">{item.name}</h3>
            <p className="type-lede stack-card__copy">{item.copy}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* 07 ------------------------------------------------------------------ */

/** A round-ended link: a range's product pages. */
function Chip({
  href,
  children,
  track,
  trackSection,
  trackCategory,
}: {
  href: string;
  children: ReactNode;
  track?: string;
  trackSection?: string;
  trackCategory?: string;
}) {
  return (
    <a href={href} className="chip" {...trackingAttributes({ track, trackSection, trackCategory })}>
      <span>{children}</span>
      <Arrow />
    </a>
  );
}

/** The range cards' colours, in order, all light against the navy section. */
const RANGE_TONES = ["lime", "paper", "lilac", "lime-soft", "lilac-soft"] as const;

/**
 * The ranges as the same stacking colour cards as Agencies we work with:
 * the name in the collage labels' voice at the top, its line and its
 * product pages at the foot. A card holding keyboard focus comes to the
 * front (globals.css), so a focused link is never covered. Photographs
 * join the cards only once every range has one.
 */
export function WhatWeMake() {
  const { ranges, invitation } = whatWeMake;
  const showImages = rangesShowImages(ranges);
  return (
    <Section id={whatWeMake.id} tone="navy" size="large" rounded className="scroll-mt-12">
      <Editorial
        heading={<h2 className="type-display">{whatWeMake.title}</h2>}
        aside={<p className="type-lede">{whatWeMake.copy}</p>}
      />
      <ul
        className="card-stack card-stack--ranges mt-section-sm"
        style={{ "--n": ranges.length } as CSSProperties}
      >
        {ranges.map((range, index) => (
          <li
            key={range.key}
            data-tone={RANGE_TONES[index % RANGE_TONES.length]}
            className="stack-card"
            style={{ "--i": index } as CSSProperties}
          >
            <h3 className="stack-card__name">{range.title}</h3>
            {showImages && range.image && (
              <LandingFigure image={range.image} sizes="(min-width: 1440px) 1344px, 92vw" />
            )}
            <div className="stack-card__foot">
              <p className="type-lede">{range.caption}</p>
              {range.links.length > 0 && (
                <div className="chips">
                  {range.links.map((link) => (
                    <Chip
                      key={link.href + link.label}
                      href={link.href}
                      track={agencyEvents.product}
                      trackSection="what_we_make"
                      trackCategory={link.product}
                    >
                      {link.label}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div data-tone="lilac" className="range-invite">
        <h3 className="type-headline">{invitation.title}</h3>
        <div className="range-invite__body">
          <p className="type-lede">{invitation.copy}</p>
          <div>
            <ArrowLink href={agencyLinks.start} strong track={agencyEvents.sendBrief} trackSection="what_we_make">
              {invitation.action}
            </ArrowLink>
          </div>
        </div>
      </div>
    </Section>
  );
}

/* 08 ------------------------------------------------------------------ */

/** A statement on lime, centred like the homepage's, the two pages that own the searches beneath. */
export function MadeForTheOccasion() {
  return (
    <Section tone="lime" size="large" rounded>
      <div className="occasion" data-reveal="up">
        <h2 className="type-display">{occasion.title}</h2>
        <p className="type-lede">{occasion.copy}</p>
        {occasion.links.length > 0 && (
          <ul className="occasion__links">
            {occasion.links.map((link) => (
              <li key={link.href}>
                <ArrowLink href={link.href} strong>
                  {link.label}
                </ArrowLink>
              </li>
            ))}
          </ul>
        )}
      </div>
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
        sizes="(min-width: 1024px) 55vw, 90vw"
      />
      <div className="work__text">
        <Heading className="work__title">{item.title}</Heading>
        <div className="work__facts">
          <p>
            <strong>The brief</strong> {item.brief}
          </p>
          <p>
            <strong>The production decision</strong> {item.decision}
          </p>
          {item.outcome && (
            <p>
              <strong>The outcome</strong> {item.outcome}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Up to three commissioned examples, then studio concepts and development
 * work, labelled and kept apart. One piece at a time, the photograph on
 * one side and the brief on the other, changing sides down the page like
 * the About page. Hidden entirely while there is nothing approved to show.
 */
export function SelectedWork() {
  const { commissioned, studio } = splitWork(selectedWork.items);
  if (commissioned.length === 0 && studio.length === 0) return null;
  const title = commissioned.length > 0 ? selectedWork.title : selectedWork.studioTitle;
  return (
    <Section id="selected-work" tone="paper" size="large" rounded>
      <h2 className="type-display">{title}</h2>
      {commissioned.length > 0 && (
        <ul className="work-run mt-section-sm" aria-label={WORK_LABELS.commissioned}>
          {commissioned.map((item) => (
            <WorkCard key={item.id} item={item} heading="h3" />
          ))}
        </ul>
      )}
      {studio.length > 0 &&
        (commissioned.length > 0 ? (
          <section aria-labelledby="studio-work-title" className="mt-section-sm">
            <h3 id="studio-work-title" className="type-headline">
              {selectedWork.studioTitle}
            </h3>
            <ul className="work-run mt-head">
              {studio.map((item) => (
                <WorkCard key={item.id} item={item} heading="h4" />
              ))}
            </ul>
          </section>
        ) : (
          <ul className="work-run mt-section-sm">
            {studio.map((item) => (
              <WorkCard key={item.id} item={item} heading="h3" />
            ))}
          </ul>
        ))}
    </Section>
  );
}

/* 09A ----------------------------------------------------------------- */

/** The three ways to make it, on navy, lilac and lime: from an established product to a new one. */
const ROUTE_TONES = ["navy", "lilac", "lime"] as const;
/** The six steps of a brief, against the soft lilac section. */
const STEP_TONES = ["paper", "lilac", "navy", "lime", "paper", "lilac"] as const;

/**
 * Three toned parts, each with the rounded edge that laps the one before:
 * the three ways to make it and the six steps of a brief as colour tiles,
 * three to a row from desktop, each settling in one by one as it scrolls
 * into view; then the short answers on navy, each question opposite its
 * answer.
 */
export function IdeaToDelivery({ guide }: { guide: GuideLocation }) {
  const d = ideaToDelivery;
  const processId = legacy(guide, legacyAnchors.process) ?? "process-title";
  return (
    <div id={d.id} className="scroll-mt-12">
      <Section tone="paper" size="large" rounded>
        <Editorial
          stackMd
          heading={<h2 className="type-display">{d.title}</h2>}
          aside={<p className="type-lede">{d.copy}</p>}
        />
        <section aria-labelledby="routes-title" className="mt-section-sm">
          <h3 id="routes-title" className="type-headline">
            {d.routesTitle}
          </h3>
          <ol className="tile-row mt-head">
            {d.routes.map((route, index) => (
              <li
                key={route.key}
                data-reveal=""
                data-tone={ROUTE_TONES[index % ROUTE_TONES.length]}
                className="row-tile"
              >
                <h4 className="row-tile__name">{route.name}</h4>
                <p className="type-lede">{route.what}</p>
                <div className="row-tile__foot">
                  <p className="type-body text-muted">
                    <strong className="row-tile__label">Makes sense when</strong> {route.when}
                  </p>
                  <p className="type-body text-muted">
                    <strong className="row-tile__label">Limited by</strong> {route.limit}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </Section>

      <Section tone="lilac-soft" size="large" rounded>
        <section aria-labelledby={processId}>
          <h3 id={processId} className="type-display scroll-mt-28">
            {d.processTitle}
          </h3>
          <ol className="tile-row tile-row--steps mt-section-sm">
            {d.process.map((step, index) => (
              <li
                key={step.title}
                data-reveal=""
                data-tone={STEP_TONES[index % STEP_TONES.length]}
                className="row-tile"
              >
                <h4 className="row-tile__name">{step.title}</h4>
                <p className="type-body row-tile__foot text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <ul className="tile-row-links">
            <li>
              <ArrowLink href={d.servicesLink.href}>{d.servicesLink.label}</ArrowLink>
            </li>
            <li>
              <ArrowLink href={d.whiteLabelLink.href}>{d.whiteLabelLink.label}</ArrowLink>
            </li>
          </ul>
        </section>
      </Section>

      <Section tone="navy" size="large" rounded>
        <section aria-labelledby="answers-title">
          <h3 id="answers-title" className="type-display">
            {d.answersTitle}
          </h3>
          <ul className="answers mt-section-sm">
            {d.answers.map((item) => {
              const more = guide.onPage ? `#${item.guideChapter}` : guide.href;
              return (
                <li key={item.key} className="answer">
                  <h4 id={legacy(guide, item.legacyId)} className="answer__q scroll-mt-28">
                    {item.question}
                  </h4>
                  <div className="answer__a">
                    <p className="type-lede">{item.answer}</p>
                    {more && (
                      <ArrowLink
                        href={more}
                        track={agencyEvents.resource}
                        trackSection="idea_to_delivery"
                        trackCategory={item.key}
                      >
                        More in the agency guide
                      </ArrowLink>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </Section>
    </div>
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

/** The tiles' colours on the navy-soft surface, in order. */
const TILE_TONES = ["lime", "lilac", "paper", "lime-soft", "navy", "lilac-soft"] as const;

function ResourceTile({ card, index }: { card: ResourceCard; index: number }) {
  return (
    <a
      href={card.href}
      data-tone={TILE_TONES[index % TILE_TONES.length]}
      className="resource-tile"
      data-track={agencyEvents.resource}
      data-track-section="agency_resources"
      data-track-category={card.key}
    >
      <h3 className="resource-tile__title">{card.title}</h3>
      {card.description && <p className="type-body text-muted max-w-[46ch]">{card.description}</p>}
      <span className="link-arrow resource-tile__action">
        <span className="u-wipe u-accent">{card.action}</span>
        <Arrow direction={card.onPage ? "down" : "right"} />
      </span>
    </a>
  );
}

/**
 * Up to six curated resources, resolved at build time, as toned tiles.
 * None: the row is not there. One: a single wide tile. Two: side by side.
 * Three to six: a collage, the first resource large beside the next two
 * and the rest beneath. Stacked on phones.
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
      <ul className={`resources resources--${layout} mt-section-sm`}>
        {cards.map((card, index) => (
          <li key={card.key} id={card === guideCard ? legacyAnchors.guide : undefined} className="scroll-mt-28">
            <ResourceTile card={card} index={index} />
          </li>
        ))}
      </ul>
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
