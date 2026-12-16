import Link from "next/link";
import type { Crumb } from "@/lib/schema/organization";

/**
 * The visible trail above an article or archive: Home / Insights / Topic.
 * The current page is the H1 straight beneath, so the trail stops at its
 * parent; the structured BreadcrumbList (lib/insights/schema.ts) names
 * the page as its last step, which is the convention there.
 */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const trail = crumbs.filter((crumb) => crumb.path);
  return (
    <nav aria-label="Breadcrumb" className="crumbs type-meta">
      <ol>
        {trail.map((crumb) => (
          <li key={crumb.path}>
            <Link href={crumb.path!} className="crumbs__link">
              {crumb.name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
