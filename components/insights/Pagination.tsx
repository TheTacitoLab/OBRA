import Link from "next/link";
import { Arrow } from "@/components/site/Button";
import { listingPagePath } from "@/lib/insights/paths";

/**
 * Previous, the page numbers, Next. Page 1 is the listing's own URL (no
 * /page/1/). Long runs collapse to the first, the last and the pages
 * either side of the current one. Nothing renders for a single page.
 */
export function Pagination({
  page,
  pages,
  category,
}: {
  page: number;
  pages: number;
  category?: string;
}) {
  if (pages <= 1) return null;
  const href = (n: number) => listingPagePath(n, category);
  const numbers = pageWindow(page, pages);
  return (
    <nav aria-label="Pagination" className="pager">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className="pager__step">
          <span className="pager__arrow pager__arrow--back" aria-hidden="true">
            <Arrow className="btn__arrow" />
          </span>
          Previous<span className="sr-only"> page</span>
        </Link>
      ) : (
        <span className="pager__step" aria-hidden="true" data-disabled="true">
          Previous
        </span>
      )}
      <ol className="pager__pages">
        {numbers.map((n, index) =>
          n === null ? (
            <li key={`gap-${index}`} aria-hidden="true" className="pager__gap">
              &hellip;
            </li>
          ) : (
            <li key={n}>
              <Link
                href={href(n)}
                className="pager__num"
                aria-current={n === page ? "page" : undefined}
              >
                <span className="sr-only">Page </span>
                {n}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className="pager__step">
          Next<span className="sr-only"> page</span>
          <span className="pager__arrow" aria-hidden="true">
            <Arrow className="btn__arrow" />
          </span>
        </Link>
      ) : (
        <span className="pager__step" aria-hidden="true" data-disabled="true">
          Next
        </span>
      )}
    </nav>
  );
}

/** 1 … 4 5 6 … 25: the ends and the neighbours of the current page. */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && n - previous === 2) out.push(previous + 1);
    else if (previous !== undefined && n - previous > 2) out.push(null);
    out.push(n);
  });
  return out;
}
