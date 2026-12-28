"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createWriter, easeOut, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

type Script = {
  chip: string;
  /** What the visitor writes. The parts in pairs are the ones the site understands: [words, row]. */
  ask: readonly (string | readonly [string, number])[];
  ticket: string;
  rows: readonly (readonly [string, string])[];
  done: string;
  reply: string;
};

/** Scripted on purpose: this shows the interaction, and says so under the stage. */
const SCRIPTS: readonly Script[] = [
  {
    chip: "Bakery",
    ask: ["Can I get ", ["two sourdoughs", 0], " on ", ["Saturday", 1], " at ", ["nine", 2], "?"],
    ticket: "Pre-order",
    rows: [["Order", "2 sourdoughs"], ["Day", "Saturday"], ["Pickup", "9:00"]],
    done: "Order held",
    reply: "They're yours. Pay when you collect.",
  },
  {
    chip: "Clinic",
    ask: ["My ", ["knee hurts", 0], " when I run. Anything ", ["Thursday", 1], " ", ["after work", 2], "?"],
    ticket: "Appointment",
    rows: [["Visit", "Knee check"], ["Day", "Thursday"], ["Time", "17:30"]],
    done: "Visit booked",
    reply: "Booked. Bring your running shoes.",
  },
  {
    chip: "Studio",
    ask: ["We need a ", ["new website", 0], " for our ", ["hotel", 1], " by ", ["March", 2], "."],
    ticket: "Enquiry",
    rows: [["Project", "New website"], ["Client", "Hotel"], ["Launch", "March"]],
    done: "Brief sent",
    reply: "Got it. The studio has your brief.",
  },
];

const words = (part: Script["ask"][number]) => (typeof part === "string" ? part : part[0]);

/** AI-powered websites: a plain sentence goes in, and the site fills the form itself. */
export function AssistantDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const [pick, setPick] = useState(0);
  const run = useRef({ t: 0, replay: -1, raf: 0 });

  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { put, attr } = writer;
    const { t: scroll, replay } = run.current;
    const t = replay >= 0 ? replay : seg(scroll, 0.06, 0.74);
    // The sentence is written over its own faint copy, so the card is never empty or re-flowing.
    const parts = Array.from(el.querySelectorAll<HTMLElement>("[data-part]"));
    const total = parts.reduce((sum, p) => sum + Number(p.dataset.part), 0);
    const typed = total * seg(t, 0, 0.4);
    let before = 0;
    parts.forEach((part) => {
      const length = Number(part.dataset.part);
      put(part, "--typed", `${(seg(typed, before, before + length) * 100).toFixed(1)}%`);
      before += length;
    });
    el.querySelectorAll<HTMLElement>("[data-key]").forEach((key) => {
      const k = Number(key.dataset.key);
      put(key, "--mark", easeOut(seg(t, 0.42 + k * 0.12, 0.52 + k * 0.12)).toFixed(3));
    });
    el.querySelectorAll<HTMLElement>("[data-answer]").forEach((row, k) => put(row, "--in", easeOut(seg(t, 0.48 + k * 0.12, 0.6 + k * 0.12)).toFixed(3)));
    const done = easeOut(seg(t, 0.86, 0.98));
    put(el, "--done", done.toFixed(3));
    attr(el, "data-done", done > 0.5 ? "" : null);
    put(el, "--tilt", (1 - easeOut(seg(t, 0, 0.7))).toFixed(3));
  };

  // Everything drawn is a style on fresh nodes after a new question, so it is drawn again.
  useEffect(() => {
    draw();
  });
  useEffect(() => {
    const held = run.current;
    return () => cancelAnimationFrame(held.raf);
  }, []);

  // A new question replays the whole exchange, on its own clock.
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
      r.replay = Math.min(1, (now - from) / 2800);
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
      <div className="demo-ask__side">
        <div className="demo-ask__chips" role="group" aria-label="Try another business">
          {SCRIPTS.map((s, k) => (
            <button key={s.chip} type="button" aria-pressed={k === pick} onClick={() => ask(k)}>
              {s.chip}
            </button>
          ))}
        </div>
        <p className="demo-ask__text" key={script.chip}>
          <span className="sr-only">{script.ask.map(words).join("")}</span>
          <span aria-hidden="true">
            {script.ask.map((part, k) => (
              <span key={k} data-part={words(part).length} data-key={typeof part === "string" ? undefined : part[1]}>
                {words(part)}
              </span>
            ))}
          </span>
        </p>
        <p className="demo-ask__reply">{script.reply}</p>
      </div>
      <div className="demo-ask__ticket" key={script.ticket}>
        <p className="demo-ask__name">{script.ticket}</p>
        <ol>
          {script.rows.map(([label, value], k) => (
            <li key={label} data-answer data-row={k}>
              <span>{label}</span>
              <strong>{value}</strong>
            </li>
          ))}
        </ol>
        <p className="demo-ask__done">{script.done}</p>
      </div>
    </div>
  );
}
