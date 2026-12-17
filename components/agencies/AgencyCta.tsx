import { Section } from "../site/Section";
import { Editorial } from "../site/Editorial";
import { ArrowLink, Button } from "../site/Button";
import { BriefTemplateLink } from "./BriefTemplateLink";
import { agencyEvents, agencyLinks } from "@/content/agencies";

/**
 * The dark closing section of the agencies page, in place of ClosingCta:
 * the page's one closing invitation, with the same primary action as the
 * hero and What are you working on? ("Discuss a project").
 */
export function AgencyCta() {
  return (
    <Section id="send-a-brief" tone="navy" size="large" className="cta-dark">
      <Editorial
        stackMd
        heading={
          <h2 className="type-display">
            {/* A space before the break keeps the words apart in the text. */}
            Got something <br />
            live?
          </h2>
        }
        aside={
          <div className="flex flex-col gap-body">
            <div className="flex flex-col gap-4">
              <p className="type-lede">Send us whatever you have.</p>
              <p className="type-body text-muted">
                A finished specification is welcome. A deck, quantity range and
                deadline are enough to start a useful conversation.
              </p>
              <p className="type-body text-muted">
                We will look at what is realistic, where the product can be
                pushed further and which decisions matter first.
              </p>
            </div>
            <div className="flex flex-col items-start gap-3">
              <Button href={agencyLinks.start} track={agencyEvents.sendBrief} trackSection="closing_cta">
                Discuss a project
              </Button>
              <ArrowLink href={agencyLinks.start} track={agencyEvents.tradePricing} trackSection="closing_cta">
                Request agency trade pricing
              </ArrowLink>
              <BriefTemplateLink />
            </div>
          </div>
        }
      />
    </Section>
  );
}
