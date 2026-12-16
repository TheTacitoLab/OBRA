import Link from "next/link";
import type { ReactNode } from "react";

type ArrowDirection = "right" | "down";

/** Thin arrow used by buttons and arrow links. Decorative. "down" is for
 * links that scroll to a section further down the same page. */
export function Arrow({
  className = "btn__arrow",
  direction = "right",
}: {
  className?: string;
  direction?: ArrowDirection;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={direction === "down" ? `${className} btn__arrow--down` : className}
    >
      <path
        d={
          direction === "down"
            ? "M8 2.5v11M3.5 9 8 13.5 12.5 9"
            : "M2.5 8h11M9 3.5 13.5 8 9 12.5"
        }
      />
    </svg>
  );
}

type Variant = "primary" | "outline" | "nav";

/** The click-event attributes read by components/site/Attribution.tsx. */
type Tracking = {
  /** The event name, e.g. "get_in_touch_click". */
  track?: string;
  /** Where on the page the link sits, e.g. "hero". */
  trackSection?: string;
  /** What it leads to, e.g. an audience or product slug. */
  trackCategory?: string;
  /** Insights event parameters (IDs only), e.g. destination_type. */
  trackParams?: TrackParamAttributes;
};

/** Insights event parameters carried as data attributes (IDs only). */
export type TrackParamAttributes = {
  destinationType?: string;
  destinationId?: string;
  action?: string;
  assetId?: string;
};

export const trackParamAttributes = (params: TrackParamAttributes = {}) => ({
  "data-track-destination-type": params.destinationType,
  "data-track-destination-id": params.destinationId,
  "data-track-action": params.action,
  "data-track-asset-id": params.assetId,
});

export const trackingAttributes = ({
  track,
  trackSection,
  trackCategory,
  trackParams,
}: Tracking) =>
  track
    ? {
        "data-track": track,
        "data-track-section": trackSection,
        "data-track-category": trackCategory,
        ...trackParamAttributes(trackParams),
      }
    : {};

/**
 * Solid, squared button. `plain` renders an <a> instead of next/link, for
 * in-page hash links the sheet script handles itself. `track` names the
 * click event (components/site/Attribution.tsx); a tracked link is always a
 * plain anchor, because the tracker decorates links to the enquiry form at
 * click time and next/link would navigate to its own href instead.
 */
export function Button({
  href,
  children,
  variant = "primary",
  className = "",
  plain = false,
  track,
  trackSection,
  trackCategory,
  trackParams,
  arrow = "right",
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  className?: string;
  plain?: boolean;
  arrow?: ArrowDirection;
} & Tracking) {
  const classes = `btn btn-${variant} ${className}`;
  if (plain || track) {
    return (
      <a
        href={href}
        className={classes}
        {...trackingAttributes({ track, trackSection, trackCategory, trackParams })}
      >
        <span>{children}</span>
        <Arrow direction={arrow} />
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      <span>{children}</span>
      <Arrow direction={arrow} />
    </Link>
  );
}

/**
 * Text with an underline wipe and an arrow. The default is the quiet
 * secondary action; `strong` is the editorial call to action the homepage
 * and About page use in place of boxed buttons: larger, bolder, in the
 * surface's own text colour, the underline in that colour too.
 */
export function ArrowLink({
  href,
  children,
  className = "",
  plain = false,
  strong = false,
  track,
  trackSection,
  trackCategory,
  trackParams,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  plain?: boolean;
  strong?: boolean;
} & Tracking) {
  const classes = `link-arrow ${strong ? "link-arrow--strong" : ""} ${className}`;
  const inner = (
    <>
      <span className={strong ? "u-wipe u-strong" : "u-wipe u-accent"}>
        {children}
      </span>
      <Arrow />
    </>
  );
  if (plain || track) {
    return (
      <a
        href={href}
        className={classes}
        {...trackingAttributes({ track, trackSection, trackCategory, trackParams })}
      >
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  );
}
