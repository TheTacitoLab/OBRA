import { Sheet } from "./Sheet";
import { HeroVideo } from "./HeroVideo";
import { Container } from "../site/Container";
import { hero } from "@/content/home";

/**
 * The opening statement, on navy and exactly the first screen, over a
 * quiet film of the work being made (HeroVideo.tsx): "Where great ideas
 * are made". What the studio is sits on its own band beneath (Pitch.tsx).
 *
 * One composition at every width, centred on the screen, across and down:
 * a small, widely spaced eyebrow, the headline in two lines ("Where great"
 * / "ideas are made"), all off-white, then the line saying what the studio
 * does in its own two lines and the lime arrow on to the pitch.
 *
 * Only the sizes differ (globals.css, .type-hero): from 1024px the
 * headline is Bold with its longer line 70% of the screen wide; below, it
 * is Regular and fitted to the width of the screen.
 */
export function Hero() {
  return (
    <Sheet id="top" tone="navy" sectionClassName="sheet--hero">
      <HeroVideo />
      <Container className="relative flex flex-1 flex-col pb-[var(--hero-foot)] pt-[var(--hero-top)]">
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
                  <span>made</span>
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
