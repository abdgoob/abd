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
      let velocity = 0;
      let velocityTarget = 0;
      const projectTitles = gsap.utils.toArray<HTMLElement>(".project-row__title");
      const projectIndexes = gsap.utils.toArray<HTMLElement>(".project-row__index");

      const handleVelocity = (event: Event) => {
        const detail = (event as CustomEvent<{ normalized?: number; velocity: number }>).detail;
        velocityTarget = detail.normalized ?? Math.max(-1, Math.min(1, detail.velocity / 18));
      };
      // Frame-rate independent easing; the tick goes idle (no style writes) once settled.
      let settled = true;
      // Only while the project index is near the viewport; elsewhere the tick does nothing.
      let indexNear = false;
      const indexRoot = document.querySelector<HTMLElement>("[data-scroll-driven='index']");
      const indexObserver = indexRoot
        ? new IntersectionObserver(([entry]) => { indexNear = entry.isIntersecting; }, { rootMargin: "25% 0px" })
        : null;
      if (indexRoot && indexObserver) indexObserver.observe(indexRoot);
      const velocityTick = (_time: number, deltaMs: number) => {
        if (!indexNear) {
          velocityTarget = 0;
          if (settled) return;
          velocity = 0;
        }
        const dt = Math.min(deltaMs, 50) / 1000;
        velocity += (velocityTarget - velocity) * (1 - Math.exp(-dt * 5.6));
        velocityTarget *= Math.exp(-dt * 5);
        if (Math.abs(velocity) < 0.0004 && Math.abs(velocityTarget) < 0.0004) {
          if (settled) return;
          velocity = 0;
          velocityTarget = 0;
          settled = true;
        } else {
          settled = false;
        }
        // Plain transform writes: no per-frame tween objects and no style reads.
        const skew = (velocity * -0.42).toFixed(3);
        projectTitles.forEach((title, index) => {
          const x = (velocity * (index % 2 === 0 ? 18 : -18)).toFixed(2);
          title.style.transform = settled ? "" : `translate3d(${x}px,0,0) skewX(${skew}deg)`;
        });
        const indexX = (velocity * -10).toFixed(2);
        projectIndexes.forEach((item) => {
          item.style.transform = settled ? "" : `translate3d(${indexX}px,0,0)`;
        });
      };

      window.addEventListener("portfolio:scroll-velocity", handleVelocity);
      gsap.ticker.add(velocityTick);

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

      media.add("(min-width: 768px)", () => {
        // Compact project index: a light staggered reveal (the cinematic work chapter above
        // carries the heavy motion).
        gsap.utils
          .toArray<HTMLElement>(".project-row__summary")
          .forEach((target, index) => {
            gsap.fromTo(
              target,
              { y: 36, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.72,
                delay: (index % 4) * 0.04,
                ease: "power3.out",
                scrollTrigger: {
                  trigger: target,
                  start: "top 94%",
                  once: true,
                },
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
        window.removeEventListener("portfolio:scroll-velocity", handleVelocity);
        gsap.ticker.remove(velocityTick);
        indexObserver?.disconnect();
        [...projectTitles, ...projectIndexes].forEach((element) => {
          element.style.transform = "";
        });
        media.revert();
      };
    },
    { dependencies: [reducedMotion], revertOnUpdate: true },
  );

  return null;
}