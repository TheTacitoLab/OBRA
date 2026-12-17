import type { FaqItem } from "@/components/guide/Faq";
import type { LandingImage, ResourcePosition, WorkItem } from "@/lib/agencyLanding";
import { siteConfig } from "@/lib/siteConfig";

/**
 * /agencies/: the agency landing page, section by section, in page order.
 * The rules (which image-led parts may show, how the resource positions
 * resolve) are in lib/agencyLanding.ts; the full legacy guide that follows
 * the landing page is in components/agencies/AgencyGuide.tsx with its data
 * in content/agencies.ts.
 *
 * Two passages are approved and must stay word for word: the hero
 * paragraph and the white-label paragraph (marked APPROVED below). Every
 * other line is proposed copy for review.
 *
 * PHOTOGRAPHY AND CASE STUDIES
 * The page is built to stand complete without a single photograph. Every
 * image-led part reads from this file and stays hidden (or text-only)
 * until a genuine, cleared photograph is added here; no layout needs to
 * change. No stock, AI-generated or placeholder imagery, ever.
 *
 *   - `photography`: one band after the hero (section 02). Set it to a
 *     LandingImage to show it.
 *   - `ranges[].image`: What we make. Shown only once all five ranges
 *     have one, so they keep equal weight.
 *   - `occasion.image`: Made for the occasion, beside its copy.
 *   - `selectedWork`: up to three commissioned examples, and studio
 *     concepts or development work, labelled and shown apart. Each needs
 *     a photograph, the brief, one production decision, an outcome (for
 *     commissioned work) and its evidence record.
 *
 * The build stops if a photograph has no alt text or recorded rights, if
 * the same photograph is used twice, or if commissioned work lacks its
 * outcome or evidence (mediaProblems in lib/agencyLanding.ts).
 */

/* 01: Hero ------------------------------------------------------------ */

export const hero = {
  /** The h1, one forced line per entry (lib/titleFit.ts fits the longest). */
  titleLines: ["Custom merchandise", "for agencies."],
  /** APPROVED: verbatim. */
  approved:
    "We work with creative, experiential, sports marketing, PR and event production agencies as an extension of their teams, providing the expertise and capabilities of an entire merchandise department, from initial concept through to design, manufacturing and fulfilment.",
  /** Proposed: who we are, the stage of brief we take and the white-label model, inside the first 100 words. */
  support:
    "madebyobra is a British merchandise design and manufacturing studio. Bring us anything from a pitch idea to a finished specification, and we can work confidentially and fully white label.",
  primary: "Discuss a project",
  secondary: "Explore what we make",
  guideLink: "Read the agency guide",
};

/* 02: Product photography (hidden until a cleared photograph exists) --- */

export const photography: LandingImage | null = null;

/* 03-05: The three banners ------------------------------------------- */

export const madeForAgencies = {
  /** "\n" sets a line break from md; the words keep their space in the HTML. */
  title: "Made for the way\nagencies work.",
  copy: "Client brief still moving? Quantity not quite locked? Deadline very much locked? Send us what you have. We’ll help you work out what’s possible, what it’s likely to cost and what you can confidently put in front of the client.",
};

export const budget = {
  /**
   * If Q cannot substantiate this headline, switch to `fallbackTitle`
   * ("Where the budget makes a difference."). Never a promise of
   * universal savings.
   */
  title: "More of the budget\ngoes into the product.",
  fallbackTitle: "Where the budget\nmakes a difference.",
  copy: "We work directly with our manufacturing partners. Before you settle on a garment, we can compare the cost of customising an existing one with making your own, right down to the fabric, fit and finishing.",
};

export const clientRelationship = {
  /** Always on two lines: "RELATIONSHIP." needs a line of its own. */
  title: "Your Client\nRelationship.",
  /** APPROVED: verbatim. */
  approved:
    "We provide a fully white-label merchandise service, working quietly behind your agency or alongside your team whenever specialist knowledge is needed. You retain complete ownership of the client relationship.",
};

/* 06: Agencies we work with ------------------------------------------ */

export const agencyTypes = {
  title: "Agencies we work with.",
  copy: "Five kinds of agency bring us in. Each one needs something different from the product.",
  items: [
    {
      key: "creative-advertising",
      name: "Creative & Advertising",
      copy: "Turn a campaign visual into a garment your client can try on and approve.",
    },
    {
      key: "experiential-brand-activation",
      name: "Experiential & Brand Activation",
      copy: "Develop products people will want to take home from a pop-up or brand experience.",
    },
    {
      key: "sports-marketing-sponsorship",
      name: "Sports Marketing & Sponsorship",
      copy: "Create original jerseys and fan collections around a partnership, with sponsor artwork agreed before production.",
    },
    {
      key: "pr-communications",
      name: "PR & Communications",
      copy: "Plan launch gifts and press packs around the people receiving them and the date they need to arrive.",
    },
    {
      key: "event-production",
      name: "Event Production",
      copy: "Coordinate crew clothing, guest merchandise and venue handovers around the production schedule.",
    },
  ],
};

/* 07: What we make (#what-we-make) ----------------------------------- */

/** A link from a range to the product page that already answers it. */
export type RangeLink = { label: string; href: string; product: string };

export type Range = {
  key: string;
  title: string;
  caption: string;
  links: RangeLink[];
  image: LandingImage | null;
};

export const whatWeMake = {
  id: "what-we-make",
  title: "What we make.",
  copy: "Five ranges agencies ask for most. Any of them can start from an established product or be developed from scratch, and gifting and specialist pieces are possible too.",
  ranges: [
    {
      key: "clothing-streetwear",
      title: "Premium clothing & streetwear",
      caption: "T-shirts, sweats, hoodies and outerwear.",
      links: [
        { label: "T-shirts", href: "/t-shirts/", product: "t-shirts" },
        { label: "Hoodies and sweatshirts", href: "/tops/", product: "tops" },
      ],
      image: null,
    },
    {
      key: "sportswear-jerseys",
      title: "Sportswear & jerseys",
      caption:
        "Original sport-inspired merchandise, including retro football, basketball, American football, baseball and rugby jerseys.",
      links: [
        { label: "Retro football shirts", href: "/retro-football-shirts/", product: "retro-football-shirts" },
      ],
      image: null,
    },
    {
      key: "headwear",
      title: "Headwear",
      caption: "Custom caps, bucket hats and beanies.",
      links: [{ label: "Headwear", href: "/headwear/", product: "headwear" }],
      image: null,
    },
    {
      key: "bags-luggage",
      title: "Bags & luggage",
      caption: "Totes, crossbody bags, backpacks and holdalls.",
      links: [{ label: "Bags and accessories", href: "/accessories/", product: "accessories" }],
      image: null,
    },
    {
      key: "accessories-collectables",
      title: "Accessories & collectables",
      caption: "Pin badges, keyrings, patches and scarves.",
      links: [{ label: "Accessories", href: "/accessories/", product: "accessories" }],
      image: null,
    },
  ] satisfies Range[] as Range[],
  invitation: {
    title: "Something else in mind?",
    copy: "If you’re wondering whether an idea can be made at all, we’d be happy to take a look.",
    action: "Ask us about it",
  },
};

/* 08: Made for the occasion ------------------------------------------ */

export const occasion = {
  title: "Made for the occasion.",
  copy: "A limited run for a press launch needs a different approach to a giveaway for thousands of fans. Tell us where the product will end up and who it’s for. We’ll work out what makes sense for that audience.",
  /**
   * Only applications with a page of their own: festivals, and events
   * (the events page covers pop-ups, exhibitions and conferences).
   * Sponsorship campaigns have no page yet, so no link.
   */
  links: [
    { label: "Festival merchandise", href: "/festivals/" },
    { label: "Event merchandise", href: "/events/" },
  ],
  image: null as LandingImage | null,
};

/* 09: Selected work (hidden until approved examples exist) ------------ */

export const selectedWork = {
  title: "Selected work.",
  studioTitle: "From the studio.",
  items: [] as WorkItem[],
};

/* 09A: From idea to delivery ----------------------------------------- */

export const ideaToDelivery = {
  id: "from-idea-to-delivery",
  title: "From idea to delivery.",
  copy: "Three ways to make it, one route from brief to delivery, and short answers to what usually decides the project.",
  routesTitle: "Three production routes",
  routes: [
    {
      key: "branded",
      name: "Branded",
      what: "A suitable established product, made yours with colour, artwork, labels and packaging.",
      when: "Timing is tight, quantities are smaller or the specification favours a proven product.",
      limit: "What the base product already is: its fabric, fit and construction.",
    },
    {
      key: "made-to-order",
      name: "Made to Order",
      what: "Established product blocks, with the construction options, fabrics and finishes chosen for the project.",
      when: "You want something more original without developing a product from scratch.",
      limit: "The blocks and options available at your quantity.",
    },
    {
      key: "bespoke",
      name: "Bespoke",
      what: "A new fit, construction or component, developed around the idea.",
      when: "Volume, deadline and budget justify the development.",
      limit: "Minimums for fabrics, trims and components, and the time sampling takes.",
    },
  ],
  processTitle: "How a brief progresses.",
  process: [
    { title: "Feasibility and indicative costing", text: "What’s possible at your quantity and deadline, and roughly what it will cost." },
    { title: "Agreed specification", text: "Product, quantities, artwork, packing and delivery agreed before anything is made." },
    { title: "Sample and approval", text: "The sample type, cost and sign-off agreed with you first." },
    { title: "Manufacturing", text: "Made with our manufacturing partners to the approved sample." },
    { title: "Quality control", text: "Checked against the approved sample before it ships." },
    { title: "Packing and delivery", text: "Packed, labelled and delivered to where it’s going. Fulfilment, shipping and warehousing can be added to the agreed scope." },
  ],
  servicesLink: { label: "Our services", href: "/services/" },
  whiteLabelLink: { label: "White-label production", href: "/services/#white-label-production" },
  answersTitle: "What usually decides it.",
  /**
   * Cross-product guidance only, with no figures: product prices and
   * minimums belong on the product pages, and the guide's planning bands,
   * lead times and capacity are still to be confirmed (Q). `guideChapter`
   * links the answer to the guide's longer section while the guide is on
   * this page; `legacyId` takes over that chapter's address once the
   * guide has moved.
   */
  answers: [
    {
      key: "quantity",
      question: "How many do we need?",
      answer:
        "There’s no single minimum. What you can change depends on the product and the quantity per design and colour: smaller runs suit established products, and larger runs make new fabrics, trims and components practical.",
      guideChapter: "quantity",
      legacyId: "quantity",
    },
    {
      key: "cost",
      question: "What drives the delivered cost?",
      answer:
        "Quantity, construction, fabric, finishing, sampling, packing and freight. Compare finished, delivered prices rather than the price of a base garment.",
      guideChapter: "pricing",
      legacyId: "pricing",
    },
    {
      key: "goods-in",
      question: "When should it arrive?",
      answer:
        "Plan from the date the stock must be in your hands, for packing, a shoot or the event, not from the launch itself. The plan works back from that date through approvals, sampling, production, checks and freight.",
      guideChapter: "deadlines",
      legacyId: "deadlines",
    },
    {
      key: "approval",
      question: "How do artwork and samples get approved?",
      answer:
        "Send artwork or references and we’ll check them against the production method. Agree early who signs off the sample, on your side and the client’s.",
      guideChapter: "sampling",
      legacyId: "sampling",
    },
  ],
};

/* 10: What are you working on? --------------------------------------- */

export const projectCta = {
  id: "discuss-a-project",
  title: "What are you\nworking on?",
  copy: "A slide from a pitch deck is enough to get the conversation going. Tell us what you’re trying to make, roughly how many you need and when it has to arrive, if you know. You’re welcome to leave the client’s name out. We’ll help assess the production route, likely costs and timing before agreeing any development work.",
  action: "Discuss a project",
  email: siteConfig.email,
};

/* 11: Agency Resources (#agency-resources) --------------------------- */

export const resources = {
  id: "agency-resources",
  title: "Agency Resources.",
  /** Once a genuine download is in the row. */
  copyWithDownloads:
    "Practical guides, creative references and downloadable resources for the people responsible for developing, pitching and delivering merchandise projects.",
  /** Until then. */
  copy: "Practical guides and creative references for the people responsible for developing, pitching and delivering merchandise projects.",
  /**
   * The six curated positions, in order. Fill in `articleId` from each
   * article's article.md once it exists; until then a position matches the
   * published article at /insights/<slug>/. Nothing here publishes anything.
   */
  positions: [
    { key: "guide", title: "The Agency Guide to Merchandise", slug: "agency-merchandise-guide", articleId: null, action: "Read the guide" },
    { key: "costs", title: "How much does custom merchandise cost?", slug: "custom-merchandise-costs", articleId: null, action: "Explore costs" },
    { key: "deadline", title: "How long does merchandise take to produce?", slug: "event-merchandise-goods-in-date", articleId: null, action: "Plan your deadline" },
    { key: "ideas", title: "Merchandise ideas for brand activations, events and campaigns", slug: "brand-activation-merchandise-ideas", articleId: null, action: "Explore ideas" },
    { key: "brief", title: "The merchandise brief and template", slug: "agency-merchandise-brief-template", articleId: null, action: "Get the brief" },
    { key: "artwork", title: "Design and artwork resources", slug: "merchandise-design-templates", articleId: null, action: "Explore templates" },
  ] satisfies ResourcePosition[] as ResourcePosition[],
  /** True once a resource in the row is a genuine download. */
  hasDownloads: false,
};

/**
 * The full legacy guide stays on this page until the standalone guide is
 * published and tested in a coordinated release. Set this to false in that
 * release: the on-page guide then gives way to the published article, its
 * useful old addresses (#quantity, #pricing, #faqs, ...) move onto the
 * matching parts of this page, and Questions agencies ask appears. If the
 * standalone guide is not published, the on-page guide stays regardless.
 */
export const keepLegacyGuideOnPage = true;

/* 12: Questions agencies ask (#faqs once the guide has moved) --------- */

/**
 * Shown only once the legacy guide has left the page: until then the
 * guide's own FAQ is the page's one set of questions. Where a question
 * matches one in the guide, it keeps that row's address.
 */
export const questions: { id: string; title: string; copy: string; items: FaqItem[] } = {
  id: "faqs",
  title: "Questions agencies ask.",
  copy: "Short answers first. Ask us about anything we haven’t covered.",
  items: [
    {
      id: "faq-pitch-support",
      question: "Can we speak to you before we’ve won the pitch?",
      answer: [
        "Yes. We can check feasibility and indicative costs. If the pitch needs original design work or a physical sample, we’ll agree the scope with you first.",
      ],
    },
    {
      id: "faq-white-label",
      question: "Can you design and manufacture white label?",
      answer: [
        "Yes. We can design, develop and manufacture behind your agency or alongside your team, and the client relationship stays yours. We’ll agree what samples, packaging and paperwork show before production starts. [White-label production](/services/#white-label-production).",
      ],
    },
    {
      id: "faq-confidential",
      question: "Will you keep the project confidential?",
      answer: [
        "Yes. You can leave the client’s name out until you’re ready to share it, and we only show agency work publicly with permission.",
      ],
    },
    {
      id: "faq-contact-client",
      question: "Will you contact our client?",
      answer: [
        "Only if you ask us to. We’ll agree whose name appears on project communications and deliveries before work begins.",
      ],
    },
    {
      id: "faq-moq",
      question: "What’s the minimum order?",
      answer: [
        "It depends on the product and what needs customising. Share the quantity per design and colour so we can check the options.",
      ],
    },
    {
      id: "faq-agency-artwork",
      question: "Can we supply our own artwork?",
      answer: [
        "Yes. Share the artwork or a reference and tell us which details matter most. We can identify anything that needs adapting for manufacture.",
      ],
    },
    {
      id: "faq-samples",
      question: "Can we see a sample?",
      answer: [
        "Yes. We’ll agree the sample type, cost and approval process with you before production. Tell us if you need a physical sample for a presentation or shoot.",
      ],
    },
    {
      id: "faq-price",
      question: "What affects the price?",
      answer: [
        "Quantity, construction, finishing and packing all affect the delivered cost. We can compare alternatives against the same brief.",
      ],
    },
    {
      id: "faq-lead-time",
      question: "How early should we get in touch?",
      answer: [
        "As soon as you know the deadline. If someone needs the stock earlier for packing or a shoot, give us that date too.",
      ],
    },
    {
      id: "faq-trade-pricing",
      question: "Do you offer agency pricing?",
      answer: [
        "We can discuss trade pricing for suitable agency projects once we know the specification and quantities.",
      ],
    },
    {
      id: "faq-deliver-to-client",
      question: "Can you deliver to a venue or fulfilment partner?",
      answer: [
        "Yes. Share the delivery address, receiving window and labelling requirements so we can check the handover.",
      ],
    },
    {
      id: "faq-fully-bespoke",
      question: "Can you develop an entirely new product?",
      answer: [
        "Yes, where the volume and deadline allow. Send the idea or a reference. We’ll check whether new components or patterns are practical at your volume and deadline.",
      ],
    },
  ],
};

/**
 * Where the legacy guide's useful addresses land once it has moved
 * (keepLegacyGuideOnPage false). Each id is given to the matching part of
 * this page, so an old link still arrives somewhere relevant; the rest of
 * the guide's addresses lead to the standalone guide's own sections.
 */
export const legacyAnchors = {
  /** The guide's own address: the guide card in Agency Resources. */
  guide: "agency-guide",
  /** On the three banners' headings. */
  madeForAgencies: "how-agencies-use-madebyobra",
  budget: "direct-to-factory",
  clientRelationship: "white-label",
  /** On the "How a brief progresses." heading. */
  process: "concept-to-production",
  /** On What are you working on?'s heading. */
  brief: "brief",
} as const;
