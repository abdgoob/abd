"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ContributionSkyline, type SkylineHandle } from "./ContributionSkyline";
import { demoDays, DEMO_END } from "./demo-year";
import { buildModel, clamp01, dayMs, easeOutCubic, smoothstep, type ContributionDay } from "./skyline-model";

type View = "demo" | "live";

type ActivityStageProps = {
  /** The real year, or null when GitHub could not be read. Never mixed with the demo's days. */
  days: readonly ContributionDay[] | null;
  user: string;
  profileUrl: string;
};

/** Bronze ramp on paper: lightest activity -> heaviest (the site's sand, bronze and ink). */
const PALETTE = ["#d9ccb2", "#b39b70", "#826f50", "#3d3324"] as const;

/** Where each beat sits in the pinned scroll, 0..1. */
const BEATS = {
  lines: [
    [0.0, 0.14],
    [0.06, 0.2],
  ],
  rise: [0.1, 0.62],
  swing: [0.3, 1],
  stat: (i: number) => [0.56 + i * 0.07, 0.7 + i * 0.07] as const,
} as const;

/** Camera swing (radians off the corner view): steeper while it rises, opening wider as it settles. */
const SWING_FROM = 0.06;
/** The wider the chart's room, the more broadside the year is turned, so the city fills it. */
const swingTo = (aspect: number) => -(0.1 + 0.5 * clamp01((aspect - 1) / 2.6));
/** How long the year takes to rise again when the view is switched, in seconds. */
const REBUILD = 1.1;

const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

export function ActivityStage({ days, user, profileUrl }: ActivityStageProps) {
  const [view, setView] = useState<View>("demo");
  const demo = view === "demo";
  const demoModel = useMemo(() => buildModel(demoDays(), DEMO_END), []);
  const liveModel = useMemo(() => (days?.length ? buildModel(days, days.at(-1)?.date) : null), [days]);
  const model = demo ? demoModel : liveModel;
  const stats = model?.stats;
  const shownModel = useRef(model);
  const sectionRef = useRef<HTMLElement>(null);
  const skylineRef = useRef<SkylineHandle>(null);

  const nf = useMemo(() => new Intl.NumberFormat("en-US"), []);
  const df = useMemo(() => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }), []);

  const statItems = stats
    ? [
        { label: "Active days", value: stats.activeDays, units: ["day", "days"], sub: demo ? "of 365 simulated" : "of the last 365" },
        {
          label: "Busiest day",
          value: stats.busiest.count,
          units: ["contribution", "contributions"],
          sub: stats.busiest.date ? df.format(dayMs(stats.busiest.date)) : "None yet",
        },
        { label: "Longest streak", value: stats.longest.days, units: ["day", "days"], sub: "in a row" },
        {
          label: demo ? "Closing streak" : "Current streak",
          value: stats.current.days,
          units: ["day", "days"],
          sub: demo ? "to December 31" : stats.current.days ? "and counting" : "Starts with the next commit",
        },
      ]
    : [];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const lines = Array.from(section.querySelectorAll<HTMLElement>("[data-activity-line]"));
    const total = section.querySelector<HTMLElement>("[data-activity-total]");
    const statEls = Array.from(section.querySelectorAll<HTMLElement>("[data-activity-stat]"));
    const statValues = statEls.map((el) => el.querySelector<HTMLElement>("[data-activity-value]"));
    const statUnits = statEls.map((el) => el.querySelector<HTMLElement>("[data-unit-one]"));
    const targets = statEls.map((el) => Number(el.dataset.activityStat) || 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const chart = section.querySelector<HTMLElement>(".activity__chart");
    let swing = swingTo(2);
    const yearTotal = stats?.total ?? 0;
    // Switching the view lays the new year out flat and lets it rise to where the scroll is.
    let built = shownModel.current === model || reduce.matches ? 1 : 0;
    shownModel.current = model;

    const written = new WeakMap<HTMLElement, Map<string, string>>();
    const put = (el: HTMLElement | null, prop: string, value: string) => {
      if (!el) return;
      let m = written.get(el);
      if (!m) {
        m = new Map();
        written.set(el, m);
      }
      if (m.get(prop) === value) return;
      m.set(prop, value);
      el.style.setProperty(prop, value);
    };
    const putText = (el: HTMLElement | null, value: string) => {
      if (el && el.textContent !== value) el.textContent = value;
    };

    let trackTop = 0;
    let trackSpan = 1;
    const measure = () => {
      const rect = section.getBoundingClientRect();
      trackTop = rect.top + window.scrollY;
      if (chart?.clientHeight) swing = swingTo(chart.clientWidth / chart.clientHeight);
      trackSpan = Math.max(1, section.offsetHeight - window.innerHeight);
    };

    // Every frame is a pure function of p: scrolling back plays it backwards.
    const render = (p: number) => {
      lines.forEach((line, i) => {
        const [a, b] = BEATS.lines[Math.min(i, BEATS.lines.length - 1)];
        const t = easeOutCubic(seg(p, a, b));
        put(line, "clip-path", t >= 1 ? "none" : `inset(-0.2em ${((1 - t) * 100).toFixed(2)}% -0.2em 0)`);
        put(line, "transform", `translate3d(0,${((1 - t) * 0.18).toFixed(3)}em,0)`);
      });
      const rise = seg(p, ...BEATS.rise) * smoothstep(0, 1, built);
      // The headline counts the year up as the skyline rises out of it.
      putText(total, nf.format(Math.round(yearTotal * smoothstep(0, 0.92, rise))));
      const turn = seg(p, ...BEATS.swing);
      skylineRef.current?.setScene(rise, SWING_FROM + (swing - SWING_FROM) * smoothstep(0, 1, turn));
      statEls.forEach((el, i) => {
        const s = easeOutCubic(seg(p, ...BEATS.stat(i)));
        put(el, "opacity", s.toFixed(3));
        put(el, "transform", `translate3d(0,${((1 - s) * 1.4).toFixed(3)}rem,0)`);
        const shown = Math.round(targets[i] * s);
        putText(statValues[i], nf.format(shown));
        const unit = statUnits[i];
        if (unit) putText(unit, (shown === 1 ? unit.dataset.unitOne : unit.dataset.unitMany) ?? "");
      });
    };

    let raf = 0;
    let near = false;
    let pSmooth = -1;
    let last = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const pT = clamp01((window.scrollY - trackTop) / trackSpan);
      // Exponential smoothing, the same at 60 or 120 Hz; jumps (anchors, first frame) land at once.
      pSmooth = pSmooth < 0 || Math.abs(pT - pSmooth) > 0.5 ? pT : pSmooth + (pT - pSmooth) * (1 - Math.exp(-7 * dt));
      if (Math.abs(pT - pSmooth) < 0.0002) pSmooth = pT;
      built = Math.min(1, built + dt / REBUILD);
      render(pSmooth);
      if (near && (pSmooth !== pT || built < 1)) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf || !near) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const settleStatic = () => {
      measure();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      built = 1;
      render(1);
    };

    let io: IntersectionObserver | null = null;
    const start = () => {
      if (reduce.matches) {
        near = false;
        settleStatic();
        return;
      }
      measure();
      pSmooth = -1;
      render(clamp01((window.scrollY - trackTop) / trackSpan));
      near = true;
      wake();
    };
    io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting && !reduce.matches;
        if (near) {
          measure();
          wake();
        }
      },
      { rootMargin: "25% 0px" },
    );
    io.observe(section);

    const onScroll = () => wake();
    const onResize = () => {
      measure();
      pSmooth = -1;
      wake();
    };
    const onReduce = () => start();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("portfolio:layout-change", onResize);
    reduce.addEventListener("change", onReduce);
    start();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("portfolio:layout-change", onResize);
      reduce.removeEventListener("change", onReduce);
    };
  }, [nf, model, stats?.total]);

  return (
    <section
      ref={sectionRef}
      id="activity"
      className="activity"
      data-anchor-flush=""
      aria-labelledby="activity-title"
      data-activity-state={days?.length ? "ready" : "unavailable"}
      data-activity-view={view}
    >
      <div className="activity__stage">
        <header className="activity__head">
          <p className="activity__kicker">{demo ? "Creative coding" : "GitHub activity"}</p>
          <div className="activity__views" role="group" aria-label="Choose what the skyline shows">
            <button type="button" aria-pressed={demo} onClick={() => setView("demo")}>
              Skyline demo
            </button>
            <button type="button" aria-pressed={!demo} onClick={() => setView("live")}>
              Live GitHub activity
            </button>
          </div>
          <a className="activity__profile" href={profileUrl} target="_blank" rel="noopener noreferrer">
            @{user} <span aria-hidden="true">↗</span>
          </a>
        </header>

        <h2 key={`title-${view}`} id="activity-title" className="activity__title">
          {stats ? (
            <>
              <span className="activity__line" data-activity-line>
                <span data-activity-total>{nf.format(stats.total)}</span>
                {demo ? " simulated" : ""} {stats.total === 1 ? "contribution" : "contributions"}
              </span>
              <span className="activity__line" data-activity-line>
                {demo ? "as a city." : "in the last year."}
              </span>
            </>
          ) : (
            <>
              <span className="activity__line" data-activity-line>
                The year in code
              </span>
              <span className="activity__line" data-activity-line>
                lives on GitHub.
              </span>
            </>
          )}
        </h2>

        <div className="activity__chart">
          {model ? (
            <ContributionSkyline
              ref={skylineRef}
              model={model}
              palette={PALETTE}
              heightScale={1.45}
              initialMorph={0}
              unit={demo ? "simulated contribution" : "contribution"}
              source={demo ? "in an illustrative year, not GitHub statistics," : "on GitHub"}
              showYear={!demo}
              note={
                <span data-activity-note>
                  {demo
                    ? "Illustrative visualization with simulated data, not my GitHub statistics"
                    : `Real contributions from @${user}'s public GitHub calendar`}
                </span>
              }
            />
          ) : (
            <p className="activity__missing" data-activity-note>
              GitHub&apos;s calendar could not be read just now. The profile link above always has it.
            </p>
          )}
        </div>

        {statItems.length ? (
          <dl key={`stats-${view}`} className="activity__stats">
            {statItems.map((item) => (
              <div key={item.label} className="activity__stat" data-activity-stat={item.value}>
                <dt>{item.label}</dt>
                <dd>
                  <span className="activity__value" data-activity-value>
                    {nf.format(item.value)}
                  </span>{" "}
                  <span className="activity__unit" data-unit-one={item.units[0]} data-unit-many={item.units[1]}>
                    {item.value === 1 ? item.units[0] : item.units[1]}
                  </span>
                  <span className="activity__sub">{item.sub}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
