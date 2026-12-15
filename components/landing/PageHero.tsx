import type { ReactNode } from "react";
import { Section, type SectionSize } from "../site/Section";
import { Editorial } from "../site/Editorial";
import { MarkedTitle } from "../site/MarkedTitle";
import { longestWordEm } from "@/lib/titleFit";

/** A title no wider than this in em ("TOPS") takes the short composition. */
const SHORT_TITLE_EM = 4.9;

/**
 * The opening section of a studio page. Every page title is the same size
 * (the page title's share of the type scale, in globals.css): a short one
 * is not enlarged to fill the width. Two layouts:
 *
 * `full` (the product pages): side by side (a short title from lg, the
 * rest from xl) the copy sits beside the title, not at the far edge: a
 * short title gets a tight composition, a long one wraps across the width
 * the copy leaves and the copy lines up with its last line. Otherwise
 * title, copy and action stack. The title's longest word is handed to CSS
 * (--fit-em) only so that it can never be wider than the space it has.
 * See .fit-* in globals.css; there are no per-page pixel values.
 *
 * The default puts the h1 into the Editorial composition with the copy
 * beside it, bottom-aligned (the index pages: What we make, Who for,
 * Services).
 *
 * `mark` is the end of the title that takes a line of its own.
 */
export function PageHero({
  title,
  mark,
  aside,
  full = false,
  size = "large",
}: {
  title: string;
  mark?: string;
  aside: ReactNode;
  full?: boolean;
  size?: SectionSize;
}) {
  const heading = mark ? <MarkedTitle title={title} mark={mark} /> : title;
  if (full) {
    const em = longestWordEm(title);
    return (
      <Section tone="paper" size={size} hero>
        <div
          className={`fit-hero ${em <= SHORT_TITLE_EM ? "fit-hero--short" : ""}`}
          style={{ "--fit-em": em } as React.CSSProperties}
        >
          <h1 className="fit-title">{heading}</h1>
          <div className="fit-aside">{aside}</div>
        </div>
      </Section>
    );
  }

  return (
    <Section tone="paper" size={size} hero>
      <Editorial
        stackMd
        heading={<h1 className="type-display-xl">{heading}</h1>}
        aside={aside}
      />
    </Section>
  );
}
