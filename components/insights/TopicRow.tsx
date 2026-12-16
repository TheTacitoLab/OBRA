import Link from "next/link";
import { categoryPath, INSIGHTS_BASE } from "@/lib/insights/paths";
import type { CategoryKey } from "@/lib/insights/taxonomy";
import type { PublicCategory } from "@/lib/insights/types";

/**
 * All, then each topic that has at least one article, in the fixed order
 * (Planning, Costs, Products, Production, Projects). Ordinary links to
 * real archive pages, so they work without JavaScript and can be shared;
 * the current one sits on the lime, as the header's pill does.
 */
export function TopicRow({
  categories,
  current,
}: {
  categories: PublicCategory[];
  current: CategoryKey | "all" | null;
}) {
  const items = [
    { key: "all", label: "All", href: INSIGHTS_BASE },
    ...categories.map((category) => ({ key: category.key, label: category.label, href: categoryPath(category.key) })),
  ];
  return (
    <nav aria-label="Topics" className="topic-row">
      <ul>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="topic-pill"
              aria-current={current === item.key ? "page" : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
