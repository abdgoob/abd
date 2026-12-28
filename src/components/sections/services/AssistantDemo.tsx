"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createWriter, easeOut, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

/** Scripted on purpose: this shows the interaction, and says so under the stage. */
const SCRIPTS = [
  {
    chip: "Bakery",
    ask: "A bakery that takes pre-orders",
    plan: [
      ["Today", "What is fresh, first thing"],
      ["Pre-order", "Pick a day, pick a loaf"],
      ["Ask", "An assistant that knows the menu"],
      ["Visit", "Hours, map, one tap to call"],
    ],
  },
  {
    chip: "Clinic",
    ask: "A clinic where booking is painless",
    plan: [
      ["Start", "Say what you need in plain words"],
      ["Match", "The right visit is suggested"],
      ["Book", "Real times, three steps"],
      ["Prepare", "What to bring, sent after"],
    ],
  },
  {
    chip: "Studio",
    ask: "A studio that wants better enquiries",
    plan: [
      ["Work", "Projects lead, words follow"],
      ["Brief", "A short guided conversation"],
      ["Summary", "Sorted before it reaches you"],
      ["Reply", "A first draft, ready to edit"],
    ],
  },
] as const;

const RAYS = ["#c8587a", "#c9a25a", "#7fa58c", "#8a5cf0"];

/** AI-powered websites: one sentence goes into the prism, a structured answer comes out. */
export function AssistantDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const [pick, setPick] = useState(0);
  const run = useRef({ t: 0, replay: -1, raf: 0 });

  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { put } = writer;
    const { t: scroll, replay } = run.current;
    const t = replay >= 0 ? replay : seg(scroll, 0.08, 0.72);
    const text = el.querySelector<HTMLElement>("[data-ask]");
    if (text) {
      const ask = text.dataset.ask ?? "";
      const typed = ask.slice(0, Math.round(ask.length * seg(t, 0, 0.36)));
      if (text.textContent !== typed) text.textContent = typed;
    }
    put(el.querySelector("[data-beam]"), "stroke-dashoffset", (1 - seg(t, 0.34, 0.48)).toFixed(3));
    put(el.querySelector("[data-glass]"), "opacity", (0.35 + 0.65 * seg(t, 0.42, 0.54)).toFixed(3));
    el.querySelectorAll("[data-ray]").forEach((ray, k) => put(ray, "stroke-dashoffset", (1 - easeOut(seg(t, 0.48 + k * 0.05, 0.7 + k * 0.05))).toFixed(3)));
    el.querySelectorAll("[data-answer]").forEach((a, k) => {
      const shown = easeOut(seg(t, 0.62 + k * 0.07, 0.78 + k * 0.07));
      put(a, "opacity", shown.toFixed(3));
      put(a, "transform", `translate3d(${((1 - shown) * 1.2).toFixed(2)}rem,0,0)`);
    });
  };

  // The light is drawn between the boxes wherever the layout puts them.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const svg = el.querySelector("svg")!;
    const measure = () => {
      const base = el.getBoundingClientRect();
      if (!base.width) return;
      const box = (n: Element) => {
        const r = n.getBoundingClientRect();
        // The layer may be mid-transform; layout is what matters, and answers only slide sideways.
        return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top };
      };
      const ask = box(el.querySelector("[data-box]")!);
      const plan = box(el.querySelector("[data-plan]")!);
      const slots = Array.from(el.querySelectorAll<HTMLElement>("[data-answer]"));
      const stacked = plan.t > ask.b;
      const size = stacked ? Math.min(base.width, base.height) * 0.13 : Math.min(base.height * 0.2, (plan.l - ask.r) * 0.56);
      const cx = stacked ? base.width / 2 : (ask.r + plan.l) / 2 - size * 0.08;
      const cy = stacked ? (ask.b + plan.t) / 2 : base.height * 0.47;
      svg.setAttribute("viewBox", `0 0 ${base.width} ${base.height}`);
      const q = (s: string) => el.querySelector(s)!;
      q("[data-glass]").setAttribute("d", `M${cx} ${cy - size * 0.55}L${cx + size * 0.6} ${cy + size * 0.5}L${cx - size * 0.6} ${cy + size * 0.5}Z`);
      q("[data-beam]").setAttribute(
        "d",
        stacked ? `M${cx} ${ask.b}L${cx} ${cy}` : `M${ask.r} ${(ask.t + ask.b) / 2}L${cx - size * 0.28} ${cy}`,
      );
      el.querySelectorAll("[data-ray]").forEach((ray, k) => {
        const slot = slots[k];
        const x = plan.l + slot.offsetLeft + (stacked ? slot.offsetWidth / 2 : 0);
        const y = plan.t + slot.offsetTop + (stacked ? 0 : slot.offsetHeight / 2);
        ray.setAttribute("d", stacked ? `M${cx} ${cy + size * 0.2}L${x} ${y}` : `M${cx + size * 0.28} ${cy}L${x} ${y}`);
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const held = run.current;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(held.raf);
    };
  }, []);

  // A new question replays the whole exchange, on its own clock.
  useEffect(() => {
    draw();
  });
  const ask = (k: number) => {
    setPick(k);
    const r = run.current;
    cancelAnimationFrame(r.raf);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      r.replay = 1;
      return;
    }
    let from = 0;
    r.replay = 0;
    const tick = (now: number) => {
      from ||= now;
      r.replay = Math.min(1, (now - from) / 2400);
      draw();
      if (r.replay < 1) r.raf = requestAnimationFrame(tick);
    };
    r.raf = requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, (): DemoHandle => ({
    render(t) {
      run.current.t = t;
      draw();
    },
    active(on) {
      if (on) return;
      cancelAnimationFrame(run.current.raf);
      run.current.replay = -1;
    },
  }));

  const script = SCRIPTS[pick];
  return (
    <div ref={root} className="demo demo-ask">
      <svg className="demo-ask__light" aria-hidden="true">
        <path data-beam pathLength={1} />
        {RAYS.map((c) => (
          <path key={c} data-ray pathLength={1} style={{ stroke: c }} />
        ))}
        <path data-glass />
      </svg>
      <div className="demo-ask__side">
        <div className="demo-ask__box" data-box>
          <p className="demo-ask__label">What are you building?</p>
          <p className="demo-ask__text">
            <span className="sr-only">{script.ask}</span>
            <span aria-hidden="true" data-ask={script.ask} />
          </p>
        </div>
        <div className="demo-ask__chips" role="group" aria-label="Try another question">
          {SCRIPTS.map((s, k) => (
            <button key={s.chip} type="button" aria-pressed={k === pick} onClick={() => ask(k)}>
              {s.chip}
            </button>
          ))}
        </div>
      </div>
      <ol className="demo-ask__plan" data-plan>
        {script.plan.map(([name, line], k) => (
          <li key={k} data-answer style={{ borderColor: RAYS[k] }}>
            <strong>{name}</strong>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
