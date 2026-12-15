import type { ReactNode } from "react";
import type { Tone } from "../site/Section";

/**
 * One homepage chapter. Full viewport height minimum, its own tone, and the
 * inner wrapper that Sheets.tsx moves and dims as the next chapter rises.
 */
export function Sheet({
  id,
  tone,
  last = false,
  banner = false,
  className = "",
  sectionClassName = "",
  children,
}: {
  id: string;
  tone: Tone;
  last?: boolean;
  /** A text-only banner: slides in whole from the right (Reveal.tsx). */
  banner?: boolean;
  className?: string;
  sectionClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-tone={tone}
      data-last={last ? "true" : undefined}
      data-banner={banner ? "" : undefined}
      className={`sheet ${sectionClassName}`}
    >
      <div className={`sheet__inner ${className}`}>{children}</div>
    </section>
  );
}
