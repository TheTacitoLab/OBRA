import { Sheet } from "./Sheet";
import { HeroVideo } from "./HeroVideo";
import { Container } from "../site/Container";
import { hero } from "@/content/home";

/**
 * The opening statement, on navy and exactly the first screen, over a
 * quiet film of the work being made (HeroVideo.tsx): "Where great ideas
 * are made". What the studio is sits on its own band beneath (Pitch.tsx).
 *
 * Desktop, from 1024px: centred on the screen, across and down. A small,
 * widely spaced eyebrow, then the headline in two lines, "Where great" /
 * "ideas are made", all off-white at the display size (about 60% of the
 * screen wide), then the line saying what the studio does and the lime
 * arrow on to the pitch. Sizes and gaps follow the screen's width and
 * height, so the film stays in view around it.
 *
 * Tablets, 768 to 1023px: three lines at one size across the column,
 * "made" on the lime block, the line and arrow underneath. Phones: four
 * lines, each fitted to the full width ("Where" / "great" / "ideas are"
 * / "made" on a full-width lime block), the line and arrow underneath.
 * Neither shows the eyebrow.
 *
 * One h1 serves all three: the same three spans are laid out as two,
 * three or four lines in globals.css (.type-hero).
 */
export function Hero() {
  return (
    <Sheet id="top" tone="navy" sectionClassName="sheet--hero">
      <HeroVideo />
      <Container className="relative flex flex-1 flex-col pb-7 pt-[5.75rem] sm:pb-9 sm:pt-28 lg:pb-[var(--hero-foot)] lg:pt-[var(--hero-top)]">
        <div className="hero-stage">
          <div className="hero-lockup">
            <div className="hero-title">
              <p
                className="hero-eyebrow fade-in"
                style={{ "--d": "0.3s" } as React.CSSProperties}
              >
                {hero.eyebrow}
              </p>
              <h1 className="type-hero">
                <span className="rise-line type-hero__l1">
                  <span>
                    <span className="word">Where </span>
                    <span className="word">great </span>
                  </span>
                </span>
                <span
                  className="rise-line type-hero__l2"
                  style={{ "--d": "0.08s" } as React.CSSProperties}
                >
                  <span>ideas are </span>
                </span>{" "}
                <span
                  className="rise-line type-hero__l3"
                  style={{ "--d": "0.16s" } as React.CSSProperties}
                >
                  <span>
                    <span className="mark hero-made">made</span>
                  </span>
                </span>
              </h1>
              <div
                className="hero-sub fade-in"
                style={{ "--d": "0.45s" } as React.CSSProperties}
              >
                <p className="hero-sub__text">
                  {hero.sub.map((line) => (
                    // The trailing space keeps the lines apart in the text
                    // itself and is the word space where they run on.
                    <span key={line} className="line">
                      {line}{" "}
                    </span>
                  ))}
                </p>
                <a
                  href="#intro"
                  className="hero-sub__arrow"
                  aria-label="Find out more"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 4v15M5 12l7 7 7-7" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}
