"use client";

import { useEffect, useRef } from "react";

/** The name, risen letter by letter out of the page's last edge as the footer comes into view. */
export function FooterWordmark({ name }: { name: string }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const mark = ref.current;
    const footer = mark?.closest("footer");
    if (!mark || !footer) return;
    const letters = Array.from(mark.querySelectorAll<HTMLElement>("[data-letter]"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const draw = () => {
      raf = 0;
      const p = still.matches ? 1 : (window.innerHeight - footer.getBoundingClientRect().top) / footer.offsetHeight;
      letters.forEach((letter, k) => {
        const t = Math.min(1, Math.max(0, (p - 0.3 - k * 0.045) / 0.36));
        letter.style.transform = `translate3d(0,${((1 - t) ** 3 * 102).toFixed(2)}%,0)`;
      });
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    let near = false;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === near) return;
      near = entry.isIntersecting;
      if (near) window.addEventListener("scroll", wake, { passive: true });
      else window.removeEventListener("scroll", wake);
      wake();
    }, { rootMargin: "20% 0px" });
    io.observe(footer);
    window.addEventListener("resize", wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, []);

  return (
    <p ref={ref} className="fa-footer__mark" aria-hidden="true">
      {Array.from(name).map((letter, k) => (
        <span key={k} data-letter>{letter}</span>
      ))}
    </p>
  );
}
