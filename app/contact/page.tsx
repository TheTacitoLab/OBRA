import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/site/Container";
import { MarkedTitle } from "@/components/site/MarkedTitle";
import { ProjectForm, type ArticleTitles } from "@/components/forms/ProjectForm";
import { library } from "@/lib/insights/source";
import { JsonLd } from "@/components/site/JsonLd";
import { pageMetadata } from "@/lib/metadata";
import { buildPageSchema } from "@/lib/schema/organization";
import { contactHref, siteConfig } from "@/lib/siteConfig";
import { longestLineEm } from "@/lib/titleFit";

/** The headline's three lines, on every screen. */
const titleLines = ["Let’s make", "something", "great."];

const page = {
  path: contactHref,
  title: "Get in touch",
  description:
    "Tell madebyobra about your project: what you're looking to make, roughly how many you need and when you need it. We'll come back with the best way to approach it.",
};

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: page.path,
});

/**
 * Where a visitor without JavaScript lands once Web3Forms has accepted the
 * form: the live site in production, this deploy's own address on a
 * branch or preview deploy (Netlify sets both at build time).
 */
function sentUrl() {
  const base =
    process.env.CONTEXT === "production"
      ? siteConfig.url
      : (process.env.DEPLOY_PRIME_URL ?? siteConfig.url);
  return `${base.replace(/\/$/, "")}${contactHref}sent/`;
}

/**
 * The Web3Forms access key (a public, form-only key). A branch or preview
 * deploy can point at a sandbox form with WEB3FORMS_SANDBOX_KEY, so test
 * enquiries never reach the real inbox; production always uses the live
 * key in siteConfig.
 */
function formKey() {
  const sandbox = process.env.WEB3FORMS_SANDBOX_KEY;
  return process.env.CONTEXT !== "production" && sandbox && /^[0-9a-f-]{36}$/i.test(sandbox) ? sandbox : siteConfig.web3formsKey;
}

/** Published Insights articles by ID, so an enquiry from one names it. */
function articleTitles(): ArticleTitles {
  return Object.fromEntries(
    library().articles.map((article) => [article.id, { title: article.title, path: article.path }]),
  );
}

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={buildPageSchema({
          ...page,
          crumbs: [{ name: "Home", path: "/" }, { name: page.title }],
        })}
      />
      {/* Two halves from 1024px: the words on the left, the form in its
          card on the right, both centred on the screen. Stacked below
          that. See .contact in globals.css. */}
      <section data-tone="paper" className="contact bg-bg text-fg">
        <Container className="contact__wrap">
          <div className="contact__grid">
            <div className="contact__intro">
              <div className="contact__intro-in">
                <h1
                  className="type-page contact__title"
                  style={
                    { "--fit-em": longestLineEm(titleLines) } as CSSProperties
                  }
                >
                  <MarkedTitle title={titleLines.join("\n")} />
                </h1>
                <p className="type-lede contact__lede text-muted">
                  Whether you have a fully formed brief or just an idea,
                  we&rsquo;d love to hear about it. Tell us a little about
                  your project and we&rsquo;ll work out the best way to make
                  it happen.
                </p>
                <p className="type-small mt-6 text-muted">
                  Prefer email?{" "}
                  <a
                    href={`mailto:${siteConfig.email}`}
                    className="-my-3 inline-flex min-h-11 items-center text-fg"
                  >
                    <span className="u-wipe u-static">{siteConfig.email}</span>
                  </a>
                </p>
              </div>
            </div>
            <div className="contact__form">
              <ProjectForm
                accessKey={formKey()}
                subject="New project enquiry"
                articles={articleTitles()}
                sentUrl={sentUrl()}
              />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
