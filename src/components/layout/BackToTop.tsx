"use client";

import Image from "next/image";
import { useEffect, useRef, type MouseEvent } from "react";
import { getGsap } from "@/lib/gsap";

/** The page's small prism. It closes the page behind a slanted edge of light and reopens it at the top. */
export function BackToTop() {
  const veil = useRef<HTMLDivElement>(null);
  const running = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => () => void running.current?.kill(), []);

  const rise = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    // Reduced motion: the site's own anchor navigation jumps there.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !veil.current) return;
    event.preventDefault();
    if (running.current?.isActive()) return;
    const { gsap } = getGsap();
    const sheets = Array.from(veil.current.children);
    running.current = gsap
      .timeline({ onComplete: () => void gsap.set(veil.current, { visibility: "hidden" }) })
      .set(veil.current, { visibility: "visible" })
      .fromTo(sheets, { yPercent: 130 }, { yPercent: 0, duration: 0.62, ease: "power3.inOut", stagger: 0.06 })
      .add(() => {
        window.history.pushState(null, "", "#home");
        // Anchor navigation answers this by marking the hash current; the hero is still shifted by its
        // own scroll motion at that moment, so the top is asked for by number.
        window.dispatchEvent(new CustomEvent("portfolio:smooth-ready"));
        window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: 0, immediate: true } }));
        document.querySelector<HTMLElement>("[data-site-header] a")?.focus({ preventScroll: true });
      })
      .to([...sheets].reverse(), { yPercent: -130, duration: 0.72, ease: "power3.inOut", stagger: 0.06 }, "+=0.12");
  };

  return (
    <>
      <a href="#home" className="fa-footer__top" onClick={rise}>
        <span>Back to top</span>
        <span className="fa-footer__prism" aria-hidden="true">
          <Image src="/media/hero/glass-a.webp" alt="" width={579} height={532} sizes="72px" />
        </span>
      </a>
      <div ref={veil} className="fa-veil" aria-hidden="true">
        <i /><i /><i />
      </div>
    </>
  );
}
