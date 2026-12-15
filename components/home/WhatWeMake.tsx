import { Sheet } from "./Sheet";
import { Collage } from "./Collage";
import { Container } from "../site/Container";
import { ArrowLink } from "../site/Button";
import { whatWeMake } from "@/content/home";
import { makeLayout, makeTiles } from "@/content/homeMedia";

/**
 * The products, as a lookbook: the photographs framed around their
 * subjects and by the same margin on every side, then the way into the
 * full range. Its title is there for screen readers and the page outline
 * only. On navy, where the dark photographs and their lime labels sit
 * best. Rises over the first statement, and sizes to its content.
 */
export function WhatWeMake() {
  return (
    <Sheet
      id="what-we-make"
      tone="navy"
      last
      sectionClassName="sheet--round sheet--auto"
    >
      <Container className="home-chapter home-chapter--frame home-chapter--make">
        <h2 className="sr-only">{whatWeMake.title}</h2>
        <Collage
          tiles={makeTiles}
          layout={makeLayout}
          tall={{ sm: 1.15, md: 1.2, lg: 1.3 }}
          event="product_tile_click"
          section="what_we_make"
        />
        <div className="home-chapter__action" data-reveal="up">
          <ArrowLink strong href={whatWeMake.cta.href}>
            {whatWeMake.cta.label}
          </ArrowLink>
        </div>
      </Container>
    </Sheet>
  );
}
