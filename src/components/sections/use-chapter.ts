"use client";

import { useEffect, useRef, type RefObject } from "react";

/** What the header sits on while a chapter is beneath it. */
export type Tone = "dark" | "night" | "lilac" | "paper";

export type ChapterCtx = {
  /** The stage's size in px. */
  w: number;
  h: number;
  narrow: boolean;
  /** Reduced motion, or a window too short to pin: the chapter rests in its finished state. */
  still: boolean;
  /** `s` before smoothing, for shapes that must stay locked to the page itself. */
  raw: number;
};

export type Chapter = {
  /**
   * Draws the chapter at `s`, in vh of scroll: -100 as its top enters the window, 0 once pinned, `len` at
   * the end. Pure, so scrolling back plays it backwards. Returns the tone under the header.
   */
  render: (s: number, ctx: ChapterCtx) => Tone;
  measure?: (ctx: ChapterCtx) => void;
  /** Called when the chapter comes near the window or leaves it. */
  near?: (near: boolean) => void;
  dispose?: () => void;
};

export const STILL_QUERY = "(prefers-reduced-motion: reduce), (max-height: 480px)";
/** Phones, and tablets held upright: the stacked compositions. */
const NARROW_QUERY = "(max-width: 767px), (max-width: 1024px) and (orientation: portrait)";

// Two chapters can be near the window at once; only the one under the header sets its tone.
let toneOwner: symbol | null = null;

/** One pinned section: a single rAF loop that runs only while the section is near and still moving. */
export function useChapter(ref: RefObject<HTMLElement | null>, len: number, create: (section: HTMLElement) => Chapter) {
  const createRef = useRef(create);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const stage = section.querySelector<HTMLElement>("[data-stage]") ?? section;
    const chapter = createRef.current(section);
    const id = Symbol(section.id);
    const html = document.documentElement;
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    const stillQuery = window.matchMedia(STILL_QUERY);
    const narrowQuery = window.matchMedia(NARROW_QUERY);
    const ctx: ChapterCtx = { w: 1, h: 1, narrow: false, still: false, raw: 0 };

    let top = 0;
    let bottom = 0;
    let span = 1;
    let probe = 36;
    let near = false;
    let raf = 0;
    let last = 0;
    let y = -1;

    const measure = () => {
      const r = section.getBoundingClientRect();
      top = r.top + window.scrollY;
      bottom = r.bottom + window.scrollY;
      // The next section may arrive over the end of this one; from there on the header is its.
      const next = section.nextElementSibling;
      if (next) bottom = Math.min(bottom, next.getBoundingClientRect().top + window.scrollY);
      ctx.w = stage.clientWidth;
      ctx.h = stage.clientHeight;
      ctx.narrow = narrowQuery.matches;
      ctx.still = stillQuery.matches;
      span = Math.max(1, section.offsetHeight - ctx.h);
      probe = (header?.offsetHeight ?? 72) * 0.5;
      chapter.measure?.(ctx);
    };

    const release = () => {
      if (toneOwner !== id) return;
      toneOwner = null;
      delete html.dataset.finaleTone;
    };

    const draw = () => {
      const place = (d: number) => (ctx.still ? len : d <= 0 ? Math.max(-100, (d / ctx.h) * 100) : Math.min(1, d / span) * len);
      const s = place(y - top);
      ctx.raw = place(window.scrollY - top);
      const tone = chapter.render(s, ctx);
      const at = window.scrollY + probe;
      if (at >= top && at < bottom) {
        toneOwner = id;
        if (html.dataset.finaleTone !== tone) html.dataset.finaleTone = tone;
      } else release();
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const target = window.scrollY;
      // Exponential smoothing, the same at 60 and 120 Hz. Jumps (anchors, first frame) land at once.
      y = y < 0 || ctx.still || Math.abs(target - y) > ctx.h * 1.2 ? target : y + (target - y) * (1 - Math.exp(-10 * dt));
      if (Math.abs(target - y) < 0.4) y = target;
      draw();
      if (near && y !== target) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf || !near) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const relayout = () => {
      measure();
      y = -1;
      if (near) wake();
      else {
        y = window.scrollY;
        draw();
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        chapter.near?.(near);
        if (near) {
          measure();
          wake();
        } else {
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          // Left behind by a jump: rest at the end it was left by, ready for the way back.
          y = window.scrollY;
          draw();
        }
      },
      { rootMargin: "30% 0px" },
    );
    const ro = new ResizeObserver(relayout);

    measure();
    y = window.scrollY;
    draw();
    // Widths taken before the typeface arrived belong to the fallback.
    let gone = false;
    document.fonts?.ready.then(() => !gone && relayout()).catch(() => {});
    io.observe(section);
    ro.observe(stage);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("portfolio:layout-change", relayout);
    stillQuery.addEventListener("change", relayout);

    return () => {
      gone = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("portfolio:layout-change", relayout);
      stillQuery.removeEventListener("change", relayout);
      release();
      chapter.dispose?.();
    };
  }, [ref, len]);
}
