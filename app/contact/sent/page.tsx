import type { Metadata } from "next";
import { ArrowLink } from "@/components/site/Button";
import { Section } from "@/components/site/Section";
import { pageMetadata } from "@/lib/metadata";
import { contactHref } from "@/lib/siteConfig";

/**
 * The confirmation for a browser that posted the enquiry form without
 * JavaScript: Web3Forms sends the visitor here only after it has accepted
 * the message. (With JavaScript the form shows its own confirmation.)
 * noindex and not in the sitemap.
 */
export const metadata: Metadata = pageMetadata({
  title: "Message received",
  description: "Your message has reached madebyobra.",
  path: `${contactHref}sent/`,
  noindex: true,
});

export default function SentPage() {
  return (
    <Section tone="paper" size="large" hero>
      <h1 className="type-headline">Message received.</h1>
      <p className="type-body mt-3 max-w-[40ch] text-muted">
        Thank you. We&rsquo;ll read it properly and reply with a plan.
      </p>
      <ArrowLink href="/" className="mt-6">
        Back to the homepage
      </ArrowLink>
    </Section>
  );
}
