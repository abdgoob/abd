"use client";

import Image from "next/image";
import { useRef } from "react";
import { processSteps, site } from "@/data/site";
import { createWriter, easeOut, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import { useChapter } from "./use-chapter";
import "./finale.css";

/** vh of scroll for each stage, then the hold. */
const RUN = 50;
/** The finished page rests, then holds still while About arrives over it. */
const REST = 14;
const COVER = 100;
const LEN = RUN * processSteps.length + REST + COVER;
const COLUMNS = 12;

type Pose = { x: number; y: number; w: number; h: number };
/**
 * The page on the artboard is this site's own opening. Each part has a rough place (the first working
 * preview) and a refined one, as fractions of the artboard.
 */
const PARTS: Record<string, { rough: Pose; fine: Pose; narrow?: { rough: Pose; fine: Pose } }> = {
  brand: { rough: { x: 0.05, y: 0.07, w: 0.13, h: 0.05 }, fine: { x: 0.04, y: 0.06, w: 0.13, h: 0.05 }, narrow: { rough: { x: 0.08, y: 0.05, w: 0.34, h: 0.04 }, fine: { x: 0.06, y: 0.045, w: 0.34, h: 0.04 } } },
  links: { rough: { x: 0.6, y: 0.09, w: 0.33, h: 0.05 }, fine: { x: 0.63, y: 0.06, w: 0.33, h: 0.05 }, narrow: { rough: { x: 0.5, y: 0.07, w: 0.42, h: 0.04 }, fine: { x: 0.52, y: 0.045, w: 0.42, h: 0.04 } } },
  hello: { rough: { x: 0.12, y: 0.22, w: 0.24, h: 0.14 }, fine: { x: 0.375, y: 0.17, w: 0.25, h: 0.13 }, narrow: { rough: { x: 0.08, y: 0.17, w: 0.5, h: 0.08 }, fine: { x: 0.25, y: 0.13, w: 0.5, h: 0.08 } } },
  name: { rough: { x: 0.12, y: 0.4, w: 0.6, h: 0.24 }, fine: { x: 0.11, y: 0.33, w: 0.78, h: 0.33 }, narrow: { rough: { x: 0.08, y: 0.54, w: 0.74, h: 0.13 }, fine: { x: 0.06, y: 0.545, w: 0.88, h: 0.15 } } },
  figure: { rough: { x: 0.72, y: 0.24, w: 0.16, h: 0.52 }, fine: { x: 0.25, y: 0.265, w: 0.13, h: 0.52 }, narrow: { rough: { x: 0.56, y: 0.2, w: 0.3, h: 0.36 }, fine: { x: 0.46, y: 0.215, w: 0.3, h: 0.36 } } },
  words: { rough: { x: 0.12, y: 0.72, w: 0.38, h: 0.12 }, fine: { x: 0.04, y: 0.83, w: 0.32, h: 0.11 }, narrow: { rough: { x: 0.08, y: 0.73, w: 0.84, h: 0.1 }, fine: { x: 0.06, y: 0.74, w: 0.8, h: 0.1 } } },
  action: { rough: { x: 0.12, y: 0.88, w: 0.2, h: 0.075 }, fine: { x: 0.77, y: 0.865, w: 0.19, h: 0.075 }, narrow: { rough: { x: 0.08, y: 0.88, w: 0.6, h: 0.065 }, fine: { x: 0.06, y: 0.885, w: 0.88, h: 0.065 } } },
};
const NAMES = Object.keys(PARTS);
/** Size of the name in the first working preview, against the refined page. */
const ROUGH = 0.78;

/** Places the parts that belong to the name, from its type size (px). Proportions are the hero's own. */
function compose(type: number, em: number, bw: number, bh: number): Record<string, { rough?: Pose; fine: Pose }> {
  const box = (x: number, y: number, w: number, h: number): Pose => ({ x: x / bw, y: y / bh, w: w / bw, h: h / bh });
  const base = bh * 0.67;
  const left = (bw - em * type) / 2;
  const small = type * ROUGH;
  const button = Math.max(bh * 0.075, 34);
  return {
    hello: { rough: box(bw * 0.12, bh * 0.2, small * 1.5, small * 0.44), fine: box(bw / 2 - type * 1.5, base - type * 1.24, type * 3, type * 0.4) },
    name: { rough: box(bw * 0.12, bh * 0.66 - small * 0.8, em * small, small * 0.8), fine: box(left, base - type * 0.8, em * type, type * 0.8) },
    figure: { fine: box(left + type * 0.5, base - type * 1.08, type * 0.55, type * 1.28) },
    action: { rough: box(bw * 0.12, bh * 0.95 - button, bw * 0.2, button), fine: box(bw * 0.77, bh * 0.94 - button, bw * 0.19, button) },
  };
}
/** What each box is for, before it is anything. */
const NOTES: Record<string, string> = {
  name: "Who is this?",
  figure: "Something human",
  words: "What do they do?",
  action: "One clear next step",
};

/** How I work: one page goes from a question to a finished website while the visitor scrolls. */
export function ProcessSection() {
  const ref = useRef<HTMLElement>(null);

  useChapter(ref, LEN, (section) => {
    const { put, attr } = createWriter();
    const one = (s: string) => section.querySelector<HTMLElement>(s);
    const all = (s: string) => Array.from(section.querySelectorAll<HTMLElement>(s));
    const columns = all("[data-column]");
    const board = one("[data-board]");
    const page = one("[data-page]");
    const parts = NAMES.map((n) => one(`[data-part="${n}"]`));
    const wires = parts.map((p) => p?.querySelector<HTMLElement>("[data-wire]"));
    const looks = parts.map((p) => p?.querySelector<HTMLElement>("[data-look]"));
    const notes = parts.map((p) => p?.querySelector<HTMLElement>("[data-note]"));
    const grid = one("[data-grid]");
    const guides = all("[data-guide]");
    const plain = one("[data-plain-a]");
    const glass = one("[data-glass-a]");
    const glow = one("[data-glow]");
    const phone = one("[data-phone]");
    const status = one("[data-status]");
    const steps = all("[data-process-item]");
    const bars = all("[data-bar]");
    const name = one("[data-name]");
    const hello = one('[data-part="hello"] [data-look]');
    const words = one('[data-part="words"]');
    let bw = 1;
    let bh = 1;
    /** The name's width in its own type size. */
    let em = 5.9;

    return {
      measure() {
        if (!board || !page) return;
        bw = page.clientWidth;
        bh = page.clientHeight;
        if (name) em = name.offsetWidth / Number.parseFloat(getComputedStyle(name).fontSize) || em;
      },
      render(s, ctx) {
        // The dark breaks into the twelve columns everything will be built on.
        columns.forEach((c, k) => {
          const drop = ctx.still ? 1 : glide(seg(s, -92 + ((k * 5) % 12) * 3.2, -42 + ((k * 5) % 12) * 3.2));
          put(c, "transform", `scaleY(${(1 - drop).toFixed(4)})`);
          put(c, "visibility", drop >= 1 ? "hidden" : "inherit");
        });

        const at = ctx.still ? 4 : Math.max(0, s) / RUN;
        const draft = ctx.still ? 1 : seg(s, -34, 22);
        const build = seg(at, 0.86, 1.72);
        const refine = glide(seg(at, 1.98, 2.62));
        const launch = seg(at, 3, 3.6);

        // On a wide page the opening is composed around the name, as the real one is, so it holds
        // together whatever the shape of the window.
        const type = Math.min(bw * 0.1, bh * 0.42);
        const wide = compose(type, em, bw, bh);
        put(name, "font-size", ctx.narrow ? "" : `${(type * lerp(ROUGH, 1, refine)).toFixed(2)}px`);
        put(hello, "font-size", ctx.narrow ? "" : `${(type * 0.4 * lerp(ROUGH, 1, refine)).toFixed(2)}px`);
        put(words, "--words", ctx.narrow ? "" : `${Math.max(12, Math.min(bw * 0.0145, bh * 0.047, 19)).toFixed(1)}px`);

        parts.forEach((part, k) => {
          const place = PARTS[NAMES[k]];
          const { rough, fine } = ctx.narrow && place.narrow ? place.narrow : { ...place, ...wide[NAMES[k]] };
          const on = (key: keyof Pose) => lerp(rough[key], fine[key], refine);
          put(part, "transform", `translate3d(${(on("x") * bw).toFixed(1)}px,${(on("y") * bh).toFixed(1)}px,0)`);
          put(part, "width", `${(on("w") * bw).toFixed(1)}px`);
          put(part, "height", `${(on("h") * bh).toFixed(1)}px`);
          const drawn = easeOut(seg(draft, k * 0.1, 0.4 + k * 0.1));
          const filled = seg(build, k * 0.1, 0.4 + k * 0.1);
          // The box is drawn along its diagonal, then what it stood for takes its place.
          put(wires[k], "clip-path", `inset(0 ${((1 - drawn) * 100).toFixed(1)}% 0 0)`);
          put(wires[k], "opacity", (1 - filled).toFixed(3));
          put(looks[k], "clip-path", filled >= 1 ? "none" : `inset(0 0 ${((1 - glide(filled)) * 100).toFixed(1)}% 0)`);
          put(notes[k], "opacity", (drawn * (1 - seg(build, 0, 0.3))).toFixed(3));
        });
        put(grid, "opacity", (ctx.still ? 0 : seg(draft, 0, 0.3) * (1 - 0.55 * build) * (1 - seg(at, 2.6, 3))).toFixed(3));

        // Refining: guides appear on the lines things settle to, and a phone checks the same page.
        const guide = seg(at, 2, 2.2) * (1 - seg(at, 2.72, 3));
        guides.forEach((g) => put(g, "opacity", ctx.still ? "0" : guide.toFixed(3)));
        put(plain, "opacity", (1 - seg(at, 2.3, 2.6)).toFixed(3));
        put(glass, "opacity", seg(at, 2.3, 2.6).toFixed(3));
        put(glass, "transform", `rotate(${lerp(-10, 0, glide(seg(at, 2.3, 2.8))).toFixed(2)}deg)`);
        const settle = glide(seg(at, 2.36, 2.9));
        put(phone, "transform", `translate3d(0,${((1 - settle) * 128).toFixed(2)}%,0)`);
        put(phone, "visibility", settle > 0 ? "inherit" : "hidden");
        put(glow, "opacity", glide(launch).toFixed(3));
        put(page, "--lift", glide(launch).toFixed(3));

        const step = Math.min(3, Math.floor(at + 0.02));
        steps.forEach((el, k) => attr(el, "data-on", ctx.still || k === step ? "" : null));
        bars.forEach((b, k) => put(b, "transform", `scaleX(${seg(at, k, k + 1).toFixed(4)})`));
        const word = ["Structure", "Working preview", "Refining together", "Live"][step];
        if (status && status.textContent !== word) status.textContent = word;
        attr(board, "data-live", step === 3 ? "" : null);

        return ctx.still || s > -8 ? "paper" : "dark";
      },
    };
  });

  const part = (name: string, look: React.ReactNode) => (
    <div className={`fa-page__part fa-page__part--${name}`} data-part={name}>
      <div className="fa-page__wire" data-wire>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0L100 100M100 0L0 100" /></svg>
      </div>
      <div className="fa-page__look" data-look>{look}</div>
      {NOTES[name] ? <span className="fa-page__note" data-note>{NOTES[name]}</span> : null}
    </div>
  );

  return (
    <section ref={ref} id="process" className="fa fa-process" aria-labelledby="process-title" data-anchor-flush="" style={{ "--len": LEN } as React.CSSProperties}>
      <div className="fa__stage fa-process__stage" data-stage>
        <header className="fa-process__head">
          <h2 id="process-title">A simple process. No disappearing act.</h2>
        </header>

        <div className="fa-process__board" data-board>
          <div className="fa-page" data-page aria-hidden="true">
            <span className="fa-page__glow" data-glow />
            <span className="fa-page__grid" data-grid />
            {part("brand", "Abdullah")}
            {part("links", <><span>Work</span><span>Services</span><span>Info</span></>)}
            {part("hello", "Hi, I’m")}
            {part(
              "name",
              <span className="fa-page__name" data-name>
                <span className="fa-page__a">
                  <span data-plain-a>A</span>
                  <span className="fa-page__glass" data-glass-a>
                    <Image src="/media/hero/glass-a.webp" alt="" width={579} height={532} sizes="(max-width: 767px) 30vw, 14vw" />
                  </span>
                </span>
                bdullah
              </span>,
            )}
            {part("figure", <Image src="/media/hero/abdullah-lean.webp" alt="" fill sizes="(max-width: 767px) 30vw, 14vw" />)}
            {part("words", "I build premium e-commerce and AI-powered websites, frontend to backend.")}
            {part("action", "View selected work")}
            <span className="fa-page__guide fa-page__guide--left" data-guide />
            <span className="fa-page__guide fa-page__guide--middle" data-guide />
            <span className="fa-page__guide fa-page__guide--base" data-guide />
            <div className="fa-page__phone" data-phone>
              <span>Hi, I’m</span>
              <Image src="/media/hero/glass-a.webp" alt="" width={579} height={532} sizes="12vw" />
              <Image src="/media/hero/abdullah-lean.webp" alt="" width={790} height={1852} sizes="8vw" />
              <b>bdullah</b>
              <i>View selected work</i>
            </div>
          </div>
          <p className="fa-process__status">
            <span>The opening of this website</span>
            <span className="fa-process__state"><i aria-hidden="true" /><span data-status>Structure</span></span>
          </p>
        </div>

        <ol className="fa-process__steps">
          {processSteps.map((step) => (
            <li key={step.index} data-process-item>
              <span className="fa-process__bar" aria-hidden="true"><i data-bar /></span>
              <h3><span aria-hidden="true">{step.index}</span> {step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
        {site.whatsappUrl ? (
          <a className="fa__link fa-process__cta" href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
            <span>Start a project</span> <span className="fa__arrow" aria-hidden="true">↗</span>
          </a>
        ) : null}

        <div className="fa-process__columns" aria-hidden="true">
          {Array.from({ length: COLUMNS }, (_, k) => (
            <span key={k} data-column />
          ))}
        </div>
      </div>
    </section>
  );
}
