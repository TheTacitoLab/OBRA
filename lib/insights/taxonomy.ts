/**
 * The controlled vocabularies of the article package contract, version 1
 * (docs/insights/ARTICLE-PACKAGE-V1.md). Labels are the exact strings the
 * package uses; codes are the stable, URL-safe identifiers the site and
 * analytics use. Change a label only with a new contract version.
 */

export const SCHEMA_ID = "madebyobra.insight.v1" as const;

export const CATEGORIES = [
  { key: "planning", label: "Planning" },
  { key: "costs", label: "Costs" },
  { key: "products", label: "Products" },
  { key: "production", label: "Production" },
  { key: "projects", label: "Projects" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];
export type CategoryLabel = (typeof CATEGORIES)[number]["label"];

export const categoryByLabel = (label: string) =>
  CATEGORIES.find((category) => category.label === label);
export const categoryByKey = (key: string) =>
  CATEGORIES.find((category) => category.key === key);

/** One primary buyer per article: a sector and one of its segments. */
export const SECTORS = {
  Agencies: [
    "Experiential & Brand Activation Agencies",
    "Sports Marketing & Sponsorship Agencies",
    "Creative & Advertising Agencies",
    "PR & Communications Agencies",
    "Event Production Agencies",
    "Merchandise Agencies",
  ],
  Events: [
    "Music Festivals",
    "Major Sporting Events",
    "Conferences & Summits",
    "Exhibitions & Trade Shows",
    "Cultural & Lifestyle Events",
  ],
  Entertainment: [
    "Artists & Musicians",
    "Record Labels",
    "Podcasts",
    "Content Creators",
    "Talent Management Companies",
    "Film & Television",
    "Gaming & Esports",
    "Entertainment Venues",
  ],
  Brands: [
    "Food & Beverage",
    "Financial Services",
    "Technology",
    "Automotive",
    "Travel & Hospitality",
    "Retail & Consumer Goods",
    "Health & Fitness",
    "Professional Services",
  ],
} as const;

export type Sector = keyof typeof SECTORS;
export const SECTOR_NAMES = Object.keys(SECTORS) as Sector[];

export const PRODUCTS = [
  { code: "retro", label: "Retro" },
  { code: "sportswear", label: "Sportswear" },
  { code: "streetwear", label: "Streetwear" },
  { code: "headwear", label: "Headwear" },
  { code: "accessories", label: "Accessories" },
  { code: "gifting", label: "Gifting" },
  { code: "bags-luggage", label: "Bags & Luggage" },
  { code: "bespoke", label: "Bespoke" },
] as const;

export type ProductCode = (typeof PRODUCTS)[number]["code"];
export type ProductLabel = (typeof PRODUCTS)[number]["label"];
export const productByLabel = (label: string) =>
  PRODUCTS.find((product) => product.label === label);
export const productByCode = (code: string) =>
  PRODUCTS.find((product) => product.code === code);

export const SERVICES = [
  { code: "creative-direction", label: "Creative Direction" },
  { code: "product-development", label: "Product Development" },
  { code: "sampling-and-manufacturing", label: "Sampling & Manufacturing" },
  { code: "procurement-and-costing", label: "Procurement & Costing" },
  { code: "branding-and-packaging", label: "Branding & Packaging" },
  { code: "e-commerce", label: "E-commerce" },
  { code: "fulfilment", label: "Fulfilment" },
  { code: "event-support", label: "Event Support" },
  { code: "logistics", label: "Logistics" },
  { code: "white-label-production", label: "White Label Production" },
] as const;

export type ServiceCode = (typeof SERVICES)[number]["code"];
export type ServiceLabel = (typeof SERVICES)[number]["label"];
export const serviceByLabel = (label: string) =>
  SERVICES.find((service) => service.label === label);

/**
 * Enquiry actions. Every one leads to the existing /contact/ route with
 * the right context; "confidential" asks for a discreet conversation and
 * never promises an NDA.
 */
export const CTA_ACTIONS = {
  brief: { topic: "Send a brief", subject: "Brief" },
  quote: { topic: "Ask for a quote", subject: "Quote request" },
  feasibility: {
    topic: "Check a delivery date",
    subject: "Feasibility check",
  },
  confidential: {
    topic: "A confidential project",
    subject: "Confidential enquiry",
  },
} as const;

export type CtaAction = keyof typeof CTA_ACTIONS;
export const CTA_ACTION_KEYS = Object.keys(CTA_ACTIONS) as CtaAction[];

export const MEDIA_ROLES = ["hero", "inline"] as const;
export type MediaRole = (typeof MEDIA_ROLES)[number];

/**
 * Route names an article slug can never take, because the library uses
 * them as path segments or they would read as system pages.
 */
export const RESERVED_SLUGS = new Set([
  "page",
  "category",
  "search",
  "preview",
  "feed",
  "api",
  "admin",
  "gone",
  "rss",
  "sitemap",
  "studio",
  "drafts",
  "index",
  "new",
  "edit",
  "import",
  "export",
  "downloads",
]);

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX = 90;

/** Person profile IDs follow slug syntax (e.g. "rob-hall"). */
export const PROFILE_ID_PATTERN = SLUG_PATTERN;

/**
 * Sign-offs a person gives before publication. No automated factual
 * certification: each is a human statement, tied to the revision it
 * covered through the hash groups it depends on.
 */
export const SIGNOFFS = {
  evidence: { label: "Evidence checked", covers: ["content"] },
  accuracy: { label: "Accuracy checked", covers: ["content"] },
  originality: { label: "Original work", covers: ["content"] },
  permissions: {
    label: "Permissions and named participants cleared",
    covers: ["content", "media"],
  },
  byline: { label: "Byline confirmed", covers: ["people"] },
  reviewer: { label: "Reviewer confirmed", covers: ["people"] },
  overlap: { label: "No harmful overlap with other pages", covers: ["content"] },
  nextSteps: { label: "Useful next steps", covers: ["links"] },
} as const;

export type SignoffKey = keyof typeof SIGNOFFS;
export const SIGNOFF_KEYS = Object.keys(SIGNOFFS) as SignoffKey[];
export type HashGroup = "content" | "links" | "media" | "people";
export const HASH_GROUPS: HashGroup[] = ["content", "links", "media", "people"];
