import { audiences, pageHref, products } from "@/content/site";
import { contactHref } from "@/lib/siteConfig";
import type { ProductCode, Sector } from "./taxonomy";

/**
 * Read-only registry of the commercial pages an article may point to.
 * Built from the same content the pages themselves are built from, so it
 * can never list a page that does not exist, and nothing here can create
 * one. IDs are stable: rename a page's path and keep its ID.
 *
 * Inspected 16 Dec 2026: every path below returns a built page
 * (docs/insights/route-manifest.csv). Service anchors exist on /services/
 * but destinations are whole pages (no fragments), so /services/ is one
 * entry.
 */
export type CommercialType = "audience" | "product" | "services" | "index";

export type CommercialLink = {
  id: string;
  type: CommercialType;
  path: string;
  label: string;
};

export const commercialRegistry: CommercialLink[] = [
  ...audiences.map((page) => ({
    id: `audience.${page.slug}`,
    type: "audience" as const,
    path: pageHref(page.slug),
    label: page.title,
  })),
  ...products.map((page) => ({
    id: `product.${page.slug}`,
    type: "product" as const,
    path: pageHref(page.slug),
    label: page.title,
  })),
  { id: "services", type: "services", path: "/services/", label: "Services" },
  { id: "index.what-we-make", type: "index", path: "/what-we-make/", label: "What we make" },
  { id: "index.who-for", type: "index", path: "/who-for/", label: "Who for" },
];

export const commercialByPath = (path: string) =>
  commercialRegistry.find((entry) => entry.path === path);
export const commercialById = (id: string) =>
  commercialRegistry.find((entry) => entry.id === id);

/** The enquiry route every CTA leads to. Not a destination. */
export const CONTACT_PATH = contactHref;

/**
 * Suggestions only: the editor chooses. A product tag or the buyer's
 * sector/segment points at the page that already owns that search.
 * Products without a page of their own (Streetwear, Gifting, Bags &
 * Luggage, Bespoke) suggest nothing rather than inventing a route.
 */
const productPages: Partial<Record<ProductCode, string>> = {
  retro: "/retro-football-shirts/",
  sportswear: "/sportswear/",
  headwear: "/headwear/",
  accessories: "/accessories/",
};

const segmentPages: Record<string, string> = {
  "Music Festivals": "/festivals/",
  "Artists & Musicians": "/artists/",
  "Record Labels": "/artists/",
  "Talent Management Companies": "/artists/",
};

const sectorPages: Record<Sector, string> = {
  Agencies: "/agencies/",
  Events: "/events/",
  Entertainment: "/artists/",
  Brands: "/brands/",
};

export function suggestDestinations({
  products: productCodes,
  sector,
  segment,
  hasServices,
}: {
  products: string[];
  sector: string | null;
  segment: string | null;
  hasServices: boolean;
}): CommercialLink[] {
  const paths: string[] = [];
  if (segment && segmentPages[segment]) paths.push(segmentPages[segment]);
  if (sector && sector in sectorPages) paths.push(sectorPages[sector as Sector]);
  for (const code of productCodes) {
    const path = productPages[code as ProductCode];
    if (path) paths.push(path);
  }
  if (hasServices) paths.push("/services/");
  return [...new Set(paths)]
    .map(commercialByPath)
    .filter((entry): entry is CommercialLink => Boolean(entry));
}
