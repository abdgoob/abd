"use client";

import { useRef, type RefObject } from "react";
import { services, site } from "@/data/site";
import { createWriter, easeOut, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import { AssistantDemo } from "./services/AssistantDemo";
import { CommerceDemo } from "./services/CommerceDemo";
import type { DemoHandle } from "./services/demo";
import { LandingDemo } from "./services/LandingDemo";
import { OpticsDemo } from "./services/OpticsDemo";
import { ResponsiveDemo } from "./services/ResponsiveDemo";
import { useChapter, type ChapterCtx } from "./use-chapter";
import "./finale.css";

const DEMOS = [
  { Demo: CommerceDemo, hint: "Choose a finish and a size" },
  { Demo: AssistantDemo, hint: "Scripted, no live model" },
  { Demo: ResponsiveDemo, hint: "Drag the width" },
  { Demo: LandingDemo, hint: "Change the goal" },
  { Demo: OpticsDemo, hint: "Move across the lines" },
] as const;

/** vh of scroll: the headline, then an equal run for each capability. */
const INTRO = 78;
const RUN = 52;
const LEN = INTRO + RUN * services.length;
/** vh the spectral edge takes to cross the stage. */
const WIPE = 20;
/** How small the capabilities that are not in hand are written. */
const REST = 0.66;
/** Lean of the glass A's leg (102 across, 273 down): every wipe is cut at this angle. */
const LEAN = 102 / 273;

const TITLE = ["Premium web", "experiences with", "the whole system", "considered."];
const LEAD =
  "Strategy, design, motion and code, kept connected from start to finish.";

export function ServicesSection() {
  const ref = useRef<HTMLElement>(null);
  const a = useRef<DemoHandle>(null);
  const b = useRef<DemoHandle>(null);
  const c = useRef<DemoHandle>(null);
  const d = useRef<DemoHandle>(null);
  const e = useRef<DemoHandle>(null);
  const handles: readonly RefObject<DemoHandle | null>[] = [a, b, c, d, e];
  const jump = useRef<(k: number) => void>(() => {});

  useChapter(ref, LEN, (section) => {
    const { put, attr } = createWriter();
    const one = (s: string) => section.querySelector<HTMLElement>(s);
    const all = (s: string) => Array.from(section.querySelectorAll<HTMLElement>(s));
    const ink = one("[data-ink]");
    const halos = all("[data-halo]");
    const paperTitle = one("[data-paper-title]");
    const lines = all("[data-ink] [data-line]");
    const leads = all("[data-ink] [data-lead]");
    const engine = one("[data-engine]");
    const items = all("[data-item]");
    const names = all("[data-name]");
    const details = all("[data-detail]");
    const layers = all("[data-layer]");
    const hints = all("[data-hint]");
    const edge = one("[data-edge]");
    const frame = one("[data-frame]");
    let row = 60;
    let fw = 1;
    let fh = 1;
    let current = -1;
    let picked = 0;
    let isStill = false;
    let live = false;

    const setCurrent = (k: number) => {
      if (k === current) return;
      current = k;
      items.forEach((el, i) => attr(el.querySelector("button"), "aria-current", i === k ? "true" : null));
      details.forEach((el, i) => attr(el, "data-on", i === k ? "" : null));
      hints.forEach((el, i) => attr(el, "data-on", i === k ? "" : null));
    };
    const onStage = new Set<number>();
    const setStage = (k: number, on: boolean) => {
      const want = on && live;
      if (want === onStage.has(k)) return;
      if (want) onStage.add(k);
      else onStage.delete(k);
      handles[k].current?.active?.(want);
    };

    const drawEngine = (at: number, ctx: ChapterCtx) => {
      // `at` counts capabilities: 1.5 is halfway through the second.
      const count = services.length;
      const half = WIPE / RUN / 2;
      let y = 0;
      const focus = services.map((_, k) => {
        const inn = k === 0 ? 1 : glide(seg(at, k - half, k + half));
        const out = k === count - 1 ? 0 : glide(seg(at, k + 1 - half, k + 1 + half));
        return inn * (1 - out);
      });
      items.forEach((item, k) => {
        const s = lerp(REST, 1, focus[k]);
        if (!ctx.narrow) {
          put(item, "transform", `translate3d(0,${y.toFixed(1)}px,0)`);
          put(names[k], "transform", `scale(${s.toFixed(4)})`);
          put(names[k], "opacity", lerp(0.58, 1, focus[k]).toFixed(3));
        }
        put(item, "--on", focus[k].toFixed(3));
        y += row * s;
      });
      setCurrent(Math.min(count - 1, Math.max(0, Math.floor(at))));

      const slant = fh * LEAN;
      let edgeAt = -1;
      layers.forEach((layer, k) => {
        // The next capability is cut in from the right, over the one before it.
        const inn = k === 0 ? 1 : seg(at, k - half, k + half);
        const covered = k + 1 < count && at >= k + 1 + half;
        const shown = inn > 0 && !covered;
        put(layer, "visibility", shown ? "inherit" : "hidden");
        if (layer.inert !== (k !== current)) layer.inert = k !== current;
        setStage(k, shown);
        if (!shown) return;
        if (inn < 1) {
          const x = lerp(fw + slant * 0.5, -slant * 0.5, glide(inn));
          edgeAt = x;
          put(layer, "clip-path", `polygon(${(x + slant / 2).toFixed(1)}px 0,${fw + slant}px 0,${fw + slant}px 100%,${(x - slant / 2).toFixed(1)}px 100%)`);
        } else put(layer, "clip-path", "none");
        handles[k].current?.render(isStill ? 1 : seg(at, k - half * 0.6, k + 1 - half * 0.4));
      });
      put(edge, "visibility", edgeAt >= 0 || edgeAt < -1 ? "inherit" : "hidden");
      if (edgeAt !== -1) put(edge, "transform", `translate3d(${edgeAt.toFixed(1)}px,0,0)`);
    };

    jump.current = (k) => {
      picked = k;
      if (isStill) {
        drawEngine(k + 0.5, last);
        return;
      }
      const r = section.getBoundingClientRect();
      const span = section.offsetHeight - last.h;
      const top = r.top + window.scrollY + (span * (INTRO + RUN * (k + 0.5))) / LEN;
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: Math.round(top) } }));
    };
    let last: ChapterCtx = { w: 1, h: 1, narrow: false, still: false, raw: 0 };
    let staged = false;
    const onFocus = () => {
      if (!staged && !isStill) jump.current(0);
    };
    engine?.addEventListener("focusin", onFocus);

    return {
      measure(ctx) {
        last = ctx;
        isStill = ctx.still;
        row = names[0]?.offsetHeight ?? 60;
        fw = frame?.clientWidth ?? 1;
        fh = frame?.clientHeight ?? 1;
        if (ctx.narrow)
          items.forEach((item, k) => {
            put(item, "transform", "");
            put(names[k], "transform", "");
            put(names[k], "opacity", "");
          });
      },
      near(on) {
        live = on;
        if (!on) services.forEach((_, k) => setStage(k, false));
      },
      render(s, ctx) {
        if (ctx.still) {
          for (const el of [ink, paperTitle, engine, ...leads, ...lines, ...halos]) for (const p of ["clip-path", "transform", "opacity", "visibility"]) put(el, p, "");
          put(engine, "pointer-events", "");
          drawEngine(picked + 0.5, ctx);
          return "dark";
        }
        // A prism-shaped opening grows out of the skyline's paper until the page is ink.
        const open = Math.pow(seg(s, -46, 34), 2.1);
        const cx = ctx.w * 0.68;
        const cy = ctx.h * 0.62;
        const full = Math.hypot(ctx.w, ctx.h);
        const turn = lerp(-0.3, 0, glide(seg(s, -46, 30)));
        const prism = (r: number) => {
          const pts = [-90, 30, 150].map((deg) => {
            const q = (deg * Math.PI) / 180 + turn;
            return `${(cx + Math.cos(q) * r * 2).toFixed(1)}px ${(cy + Math.sin(q) * r * 2).toFixed(1)}px`;
          });
          return `polygon(${pts.join(",")})`;
        };
        const r = open * full * 0.95;
        const whole = open >= 1;
        put(ink, "clip-path", whole ? "none" : prism(r));
        halos.forEach((halo, k) => {
          put(halo, "visibility", open > 0 && !whole ? "inherit" : "hidden");
          if (!whole) put(halo, "clip-path", prism(r + (3 - k) * (3 + open * 26)));
        });
        put(paperTitle, "visibility", whole ? "hidden" : "inherit");

        // The headline makes way line by line, and the index takes its place.
        lines.forEach((line, k) => put(line, "transform", `translate3d(0,${(-112 * glide(seg(s, 40 + k * 4, 62 + k * 4))).toFixed(2)}%,0)`));
        leads.forEach((lead) => put(lead, "opacity", (1 - seg(s, 40, 54)).toFixed(3)));
        const inn = seg(s, 56, INTRO);
        staged = inn >= 1;
        // Unseen but still in the tab order: focus brings it on stage.
        put(engine, "pointer-events", inn > 0.5 ? "auto" : "none");
        put(engine, "opacity", seg(inn, 0, 0.5).toFixed(3));
        put(engine, "--rise", (1 - easeOut(inn)).toFixed(4));
        drawEngine(Math.max(0, s - INTRO) / RUN, ctx);
        // The header turns once the opening has reached the navigation.
        const px = ctx.w * 0.78 - cx;
        const py = Math.max(0, -s / 100) * -ctx.h + 36 - cy;
        const navInside = [90, -150, -30].every((deg) => {
          const q = (deg * Math.PI) / 180 + turn;
          return px * Math.cos(q) + py * Math.sin(q) <= r;
        });
        return whole || navInside ? "dark" : "paper";
      },
      dispose() {
        engine?.removeEventListener("focusin", onFocus);
        services.forEach((_, k) => setStage(k, false));
      },
    };
  });

  const title = (
    <>
      {TITLE.map((line, k) => (
        <span className="fa-services__line" key={line}>
          <span data-line>{line}{k < TITLE.length - 1 ? " " : ""}</span>
        </span>
      ))}
    </>
  );

  return (
    <section ref={ref} id="services" className="fa fa-services" aria-labelledby="services-title" data-anchor-flush="" style={{ "--len": LEN } as React.CSSProperties}>
      <div className="fa__stage fa-services__stage" data-stage>
        <div className="fa-services__opening" data-paper-title>
          <p className="fa__kicker">What I build</p>
          <h2 id="services-title">{title}</h2>
          <p className="fa-services__lead">{LEAD}</p>
        </div>
        {[0, 1, 2].map((k) => (
          <span key={k} className="fa-services__halo" data-halo aria-hidden="true" />
        ))}
        <div className="fa-services__ink" data-ink>
          <div className="fa-services__opening" aria-hidden="true">
            <p className="fa__kicker" data-lead>What I build</p>
            <p className="fa-services__title">{title}</p>
            <p className="fa-services__lead" data-lead>{LEAD}</p>
          </div>
          <div className="fa-services__engine" data-engine>
            <div className="fa-services__side">
              <ol className="fa-services__index" aria-label="Capabilities">
                {services.map((service, k) => (
                  <li key={service.index} data-item data-service-item>
                    <button type="button" onClick={() => jump.current(k)}>
                      <span className="fa-services__mark" aria-hidden="true" />
                      <span className="fa-services__number" aria-hidden="true">{service.index}</span>
                      <span className="fa-services__name" data-name>{service.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="fa-services__details">
                {services.map((service) => (
                  <article key={service.index} data-detail>
                    <h3>{service.title}</h3>
                    <p>{service.description}</p>
                    {site.whatsappUrl ? (
                      <a className="fa__link" href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
                        <span>{service.ctaLabel}</span> <span className="fa__arrow" aria-hidden="true">↗</span>
                      </a>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
            <div className="fa-services__demo">
              <div className="fa-services__frame" data-frame>
                {DEMOS.map(({ Demo }, k) => (
                  <div key={k} className="fa-services__layer" data-layer role="group" aria-label={`Concept demo: ${services[k].title}`}>
                    <Demo ref={handles[k]} />
                  </div>
                ))}
                <span className="fa-services__edge" data-edge aria-hidden="true"><i /><i /><i /><i /></span>
              </div>
              <p className="fa-services__caption">
                <span>Concept demo</span>
                <span className="fa-services__hints">
                  {DEMOS.map(({ hint }) => (
                    <span key={hint} data-hint>{hint}</span>
                  ))}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
