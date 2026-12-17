import type { ReactNode } from "react";

/**
 * One chapter of a long-form guide, always the same anatomy: the title, a
 * short introduction opposite it (beneath it on narrow columns), then the
 * body. No chapter numbers: the title and the space around it mark each
 * one. The body sits on the reading measure; callouts and the few
 * structured blocks (bands, prices) take the whole article column.
 * Chapters do not animate.
 */
export function GuideChapter({
  id,
  title,
  intro,
  final = false,
  children,
}: {
  id: string;
  title: ReactNode;
  intro: ReactNode;
  /** The closing chapter: the same anatomy on a soft lilac panel. */
  final?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-tone={final ? "lilac-soft" : undefined}
      className={`chapter ${final ? "chapter--final bg-bg text-fg" : ""}`}
    >
      <div className="chapter__open">
        <h2 id={`${id}-title`} className="chapter__title">
          {title}
        </h2>
        <p className="chapter__intro">{intro}</p>
      </div>
      <div className="chapter__body">{children}</div>
    </section>
  );
}

/**
 * The guide's one callout: a line worth remembering, in the display face on
 * a softly rounded lime block. Used a few times across the whole guide.
 */
export function Callout({
  children,
  support,
}: {
  children: ReactNode;
  support?: ReactNode;
}) {
  return (
    <div className="callout">
      <p className="callout__text">{children}</p>
      {support && <p className="callout__support">{support}</p>}
    </div>
  );
}
