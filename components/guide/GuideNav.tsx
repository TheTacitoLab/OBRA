export type GuideNavEntry = { id: string; label: string; short: string };

/**
 * The guide's contents, in two forms that are never shown together: a
 * sticky rail beside the article from lg, and on phones and tablets a
 * compact strip that sticks under the site header and scrolls sideways.
 * Both live inside the guide, so they only appear once the reader reaches
 * it and leave when it ends. Plain fragment links, unnumbered; GuideSpy
 * marks the current section (aria-current, shown on a lime pill like the
 * header's navigation) and keeps it in view within the strip.
 */
export function GuideRail({ entries }: { entries: GuideNavEntry[] }) {
  return (
    <nav aria-labelledby="guide-rail-title" className="guide-rail">
      <p id="guide-rail-title" className="eyebrow">
        On this page
      </p>
      <ol>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`} className="guide-link" data-guide-link="">
              {entry.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function GuideStrip({ entries }: { entries: GuideNavEntry[] }) {
  return (
    <nav aria-label="On this page" className="guide-strip">
      <ol>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`} className="guide-link" data-guide-link="">
              {entry.short}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
