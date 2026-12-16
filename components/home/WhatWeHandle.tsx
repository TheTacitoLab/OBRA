import { Sheet } from "./Sheet";
import { Collage } from "./Collage";
import { Container } from "../site/Container";
import { ArrowLink } from "../site/Button";
import { whatWeHandle } from "@/content/home";
import { handleLayout, handleTiles } from "@/content/homeMedia";

/**
 * Everything around the product: the services as photographs, framed by
 * the same margin on every side, each leading to its row on the services
 * page, then the way into the full list. Its title is there for screen
 * readers and the page outline only. Rises over the second statement,
 * and sizes to its content.
 */
export function WhatWeHandle() {
  return (
    <Sheet
      id="what-we-handle"
      tone="paper"
      last
      sectionClassName="sheet--round sheet--auto"
    >
      <Container className="home-chapter home-chapter--handle">
        <h2 className="sr-only">{whatWeHandle.title}</h2>
        <Collage
          tiles={handleTiles}
          layout={handleLayout}
          tall={{ sm: 1.1, md: 1.15, lg: 1.2 }}
          event="service_tile_click"
          section="what_we_handle"
        />
        <div className="home-chapter__action" data-reveal="up">
          <ArrowLink strong href={whatWeHandle.cta.href}>
            {whatWeHandle.cta.label}
          </ArrowLink>
        </div>
      </Container>
    </Sheet>
  );
}
