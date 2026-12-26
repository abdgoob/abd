"use client";

import { useGSAP } from "@gsap/react";
import { getGsap } from "@/lib/gsap";
import { HERO_PARALLAX } from "@/components/hero/hero-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export function ScrollMotion() {
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion) return;
      const { gsap, ScrollTrigger } = getGsap();
      gsap.registerPlugin(useGSAP);
      const media = gsap.matchMedia();
      media.add("(min-width: 768px)", () => {
        const hero = document.querySelector<HTMLElement>("[data-hero]");
        if (hero) {
          gsap.timeline({
            id: "heroScrollTimeline",
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.65,
            },
          })
            // The name and the avatar stay put: the glass A lifts out of the word instead
            // (HeroVisual), and must find its slot exactly where it left it.
            .to(".hero__title-intro", { yPercent: -28, xPercent: -3 }, 0)
            .to("[data-hero-footer]", { yPercent: -34, xPercent: 2 }, 0)
            .to(
              "[data-hero-scroll-cue]",
              { yPercent: -120, opacity: 0 },
              0,
            );
        }

        gsap.utils
          .toArray<HTMLElement>(".service-row, .process-row")
          .forEach((target) => {
            gsap.fromTo(
              target,
              { y: 54, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.82,
                ease: "power3.out",
                scrollTrigger: { trigger: target, start: "top 91%", once: true },
              },
            );
          });
      });

      media.add("all", () => {
        let heroDim = false;
        // Hero -> work chapter: the hero lags behind the scroll (parallax) and
        // darkens to ink while the chapter's soft ink edge rises over it.
        const hero = document.querySelector<HTMLElement>("[data-hero]");
        if (hero) {
          gsap.timeline({
            id: "heroToWorkTimeline",
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: true,
              // Paper header text over the darkened hero; the work chapter takes over once pinned.
              onUpdate: ({ progress }) => {
                const dim = progress > 0.5 && progress < 1;
                if (dim === heroDim) return;
                heroDim = dim;
                if (dim) document.documentElement.dataset.heroDim = "true";
                else delete document.documentElement.dataset.heroDim;
              },
            },
          })
            .fromTo(hero, { yPercent: 0 }, { yPercent: HERO_PARALLAX * 100, duration: 1 }, 0)
            .fromTo("[data-hero-fade]", { opacity: 0 }, { opacity: 0.94, duration: 1, ease: "power1.in" }, 0)
            .fromTo("[data-work-seam]", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, 0);
        }

        // The stage's own top edge dissolves out of the ink as the chapter settles into place.
        const veil = document.querySelector<HTMLElement>("[data-work-veil]");
        if (veil) {
          gsap.fromTo(
            veil,
            { opacity: 1 },
            {
              opacity: 0,
              ease: "power1.in",
              scrollTrigger: {
                trigger: veil.parentElement,
                start: "top bottom",
                end: "top top",
                scrub: true,
              },
            },
          );
        }

        gsap.utils
          .toArray<HTMLElement>(
            ".work-chapter__statement, .home-section__intro h2, .about-section h2, .contact-section h2",
          )
          .forEach((target) => {
            gsap.fromTo(
              target,
              { yPercent: 24, opacity: 0 },
              {
                yPercent: 0,
                opacity: 1,
                duration: 0.92,
                ease: "power4.out",
                scrollTrigger: { trigger: target, start: "top 91%", once: true },
              },
            );
          });

        gsap.utils.toArray<HTMLElement>(".home-section__intro > p, .about-section__grid > div").forEach((target) => {
          gsap.fromTo(
            target,
            { y: 32, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.7,
              ease: "power3.out",
              scrollTrigger: { trigger: target, start: "top 92%", once: true },
            },
          );
        });

        requestAnimationFrame(() => ScrollTrigger.refresh());
      });

      return () => {
        delete document.documentElement.dataset.heroDim;
        media.revert();
      };
    },
    { dependencies: [reducedMotion], revertOnUpdate: true },
  );

  return null;
}