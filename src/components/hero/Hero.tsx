import Image from "next/image";
import { positioning, site } from "@/data/site";
import { HeroVisual } from "@/components/hero/HeroVisual";
import { RevealText } from "@/components/motion/RevealText";

export function Hero() {
  return (
    <section id="home" className="hero" aria-labelledby="hero-title" data-hero>
      <HeroVisual />
      {/* The name is split across the glass A's slot and the rest of the word (separate
          boxes), which screen readers would announce as "A bdullah": the label keeps it whole. */}
      <h1 id="hero-title" className="hero__title" data-hero-title aria-label="Hi, I'm Abdullah">
        <RevealText text="Hi, I'm" className="hero__title-intro" />
        <span className="hero__title-name">
          {/* The first A is a glass letter (WebGL, with a still poster as fallback). The real
              letter stays in the text for search engines, screen readers and copy/paste. */}
          <span className="hero__glass-slot">
            <span className="sr-only">A</span>
            <span className="hero__glass-ground" aria-hidden="true" data-hero-glass-ground />
            <span className="hero__glass-box" aria-hidden="true" data-hero-glass-box>
              <span className="hero__glass-poster" data-hero-glass-poster>
                <Image
                  src="/media/hero/glass-a.webp"
                  alt=""
                  fill
                  sizes="(max-width: 767px) 70vw, 26vw"
                  draggable={false}
                />
              </span>
            </span>
            <span className="hero__avatar" aria-hidden="true">
              <span className="hero__avatar-shadow" data-hero-glass-ground />
              <span className="hero__avatar-reveal" data-hero-avatar-reveal>
                <span className="hero__avatar-shift" data-hero-avatar-parallax>
                  <Image
                    src="/media/hero/abdullah-lean.webp"
                    alt=""
                    width={790}
                    height={1852}
                    preload
                    sizes="(max-width: 767px) 34vw, 14vw"
                    draggable={false}
                    data-hero-avatar-image
                  />
                </span>
              </span>
            </span>
          </span>
          <span className="reveal-text hero__name-rest">
            <span className="reveal-text__inner" data-glow="bdullah">
              bdullah
            </span>
          </span>
        </span>
      </h1>
      <div className="hero__footer" data-hero-footer>
        <p>{positioning.primary}</p>
        <div className="hero__actions">
          {site.whatsappUrl ? (
            <a href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
              WhatsApp me <span aria-hidden="true">↗</span>
            </a>
          ) : null}
          <a href="#selected-work" className="hero__actions-primary">
            View selected work <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
      <span className="hero__scroll-cue" aria-hidden="true" data-hero-scroll-cue>
        Scroll to explore
      </span>
      <div className="hero__fade" aria-hidden="true" data-hero-fade />
    </section>
  );
}
