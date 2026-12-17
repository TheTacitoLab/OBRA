import { siteConfig, socialLinks } from "@/lib/siteConfig";

const SITE = siteConfig.url;

/**
 * The one Organization node, shared by every page-level graph. The stable @id
 * keeps it a single entity across pages, and `sameAs` lists the canonical
 * profile URLs the platforms themselves serve.
 */
export function organizationNode() {
  return {
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: siteConfig.name,
    url: `${SITE}/`,
    description: siteConfig.description,
    slogan: "Less bland. More brand.",
    logo: {
      "@type": "ImageObject",
      url: `${SITE}/brand/madebyobra.png`,
    },
    email: siteConfig.email,
    contactPoint: {
      "@type": "ContactPoint",
      email: siteConfig.email,
      contactType: "enquiries",
    },
    sameAs: socialLinks.map((link) => link.url),
    parentOrganization: {
      "@type": "Organization",
      name: "TACITO Group",
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: "GB",
    },
  };
}

export function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": `${SITE}/#website`,
    url: `${SITE}/`,
    name: siteConfig.name,
    inLanguage: "en-GB",
    publisher: { "@id": `${SITE}/#organization` },
  };
}

/** Organization + WebSite graph for the homepage script tag. */
export function buildHomeSchema() {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationNode(), websiteNode()],
  };
}

/** One step of a breadcrumb trail; the current page has no path. */
export type Crumb = { name: string; path?: string };

export function breadcrumbNode(page: string, crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${page}#breadcrumb`,
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      ...(crumb.path ? { item: `${SITE}${crumb.path}` } : {}),
    })),
  };
}

/**
 * WebPage + BreadcrumbList graph for a landing page. `crumbs` runs from Home
 * to the current page; the last crumb has no `item` by convention. The
 * trail is structured data only: no page shows breadcrumbs visibly.
 * `modified` is an ISO date set by hand when the page content changes.
 */
export function buildPageSchema({
  path,
  title,
  description,
  crumbs,
  modified,
  mainEntity,
}: {
  path: string;
  title: string;
  description: string;
  crumbs: Crumb[];
  modified?: string;
  /** A node the page is about (the agencies page's Service), with its own @id. */
  mainEntity?: { "@id": string } & Record<string, unknown>;
}) {
  const page = `${SITE}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      websiteNode(),
      {
        "@type": "WebPage",
        "@id": `${page}#webpage`,
        url: page,
        name: title,
        description,
        inLanguage: "en-GB",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${page}#breadcrumb` },
        ...(modified ? { dateModified: modified } : {}),
        ...(mainEntity ? { mainEntity: { "@id": mainEntity["@id"] } } : {}),
      },
      breadcrumbNode(page, crumbs),
      ...(mainEntity ? [mainEntity] : []),
    ],
  };
}

/**
 * A Service node for a page that sells one service, provided by the one
 * Organization. Only what the page itself says: no offers, prices,
 * ratings or service area.
 */
export function serviceNode({
  path,
  name,
  serviceType,
  description,
  audience,
}: {
  path: string;
  name: string;
  serviceType: string;
  description: string;
  audience: string;
}) {
  const page = `${SITE}${path}`;
  return {
    "@type": "Service",
    "@id": `${page}#service`,
    name,
    serviceType,
    description,
    url: page,
    provider: { "@id": `${SITE}/#organization` },
    audience: { "@type": "BusinessAudience", audienceType: audience },
  };
}
