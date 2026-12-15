import { Sheet } from "./Sheet";
import { Collage } from "./Collage";
import { Container } from "../site/Container";
import { whoFor } from "@/content/home";
import { whoForLayout, whoForTiles } from "@/content/homeMedia";

/**
 * The first chapter, on navy, rising over the off-white pitch: the five
 * audiences as one editorial spread, each leading to its own page. The
 * photographs are the whole section, framed by the same margin on every
 * side; its title is there for screen readers and the page outline only.
 * The section sizes to its content rather than the screen, so the lime
 * statement is already arriving beneath it.
 */
export function WhoFor() {
  return (
    <Sheet
      id="who-for"
      tone="navy"
      last
      sectionClassName="sheet--round sheet--auto"
    >
      <Container className="home-chapter home-chapter--frame home-chapter--who">
        <h2 className="sr-only">{whoFor.title}</h2>
        <Collage
          tiles={whoForTiles}
          layout={whoForLayout}
          tall={{ sm: 1.2, md: 1.16, lg: 1.3 }}
          event="who_for_tile_click"
          section="who_for"
        />
      </Container>
    </Sheet>
  );
}
