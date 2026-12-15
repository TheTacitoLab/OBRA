import { Sheet } from "./Sheet";
import { Collage } from "./Collage";
import { Container } from "../site/Container";
import { ArrowLink } from "../site/Button";
import { whatWeHandle } from "@/content/home";
import { handleLayout, handleTiles } from "@/content/homeMedia";

/**
 * Everything around the product: the title alone, then the services
 * as photographs, each leading to its row on the services page. Rises over
 * the second statement, and sizes to its content.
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
        <div className="chapter-head">
          <h2 className="type-display" data-reveal="left">
            {whatWeHandle.title}
          </h2>
        </div>
        <Collage
          className="home-chapter__media"
          tiles={handleTiles}
          layout={handleLayout}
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
