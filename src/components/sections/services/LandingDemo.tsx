"use client";

import { useImperativeHandle, useMemo, useRef, useState } from "react";
import { createWriter, easeOut, glide, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

/** Heights in % of the page. */
const MODULES = { opening: 31, reasons: 19, proof: 11, offer: 19, action: 14 } as const;
type Module = keyof typeof MODULES;
const IDS = Object.keys(MODULES) as Module[];
const GAP = 1.5;

const GOALS: readonly { name: string; line: string; action: string; order: readonly Module[] }[] = [
  { name: "Launch", line: "Meet the new one.", action: "Be first", order: ["opening", "reasons", "proof", "offer", "action"] },
  { name: "Campaign", line: "One message. One page.", action: "See the offer", order: ["opening", "offer", "reasons", "proof", "action"] },
  { name: "Sign-ups", line: "Save your place.", action: "Join the list", order: ["opening", "action", "reasons", "proof", "offer"] },
];

/** Landing pages: loose parts stack into one page, and the goal decides their order. */
export function LandingDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const [goal, setGoal] = useState(0);
  const { line, action, order } = GOALS[goal];

  const top = (id: Module) => order.slice(0, order.indexOf(id)).reduce((sum, m) => sum + MODULES[m] + GAP, 0);

  useImperativeHandle(ref, (): DemoHandle => ({
    render(t) {
      const el = root.current;
      if (!el) return;
      const { put } = writer;
      const flat = glide(seg(t, 0.3, 0.68));
      const loose = 1 - flat;
      put(el.querySelector("[data-page]"), "transform", `rotateX(${(54 * loose).toFixed(2)}deg) rotateZ(${(-34 * loose).toFixed(2)}deg) scale(${(1 - 0.24 * loose).toFixed(3)})`);
      el.querySelectorAll<HTMLElement>("[data-lift]").forEach((part, k) => {
        const land = easeOut(seg(t, k * 0.05, 0.2 + k * 0.05));
        put(part, "opacity", land.toFixed(3));
        put(part, "transform", `translate3d(0,0,${(loose * (2 - k) * 40 + (1 - land) * 160).toFixed(1)}px)`);
      });
      put(el.querySelector("[data-glow]"), "opacity", flat.toFixed(3));
    },
  }));

  return (
    <div ref={root} className="demo demo-land">
      <span className="demo-land__glow" data-glow aria-hidden="true" />
      <div className="demo-land__scene" aria-hidden="true">
        <div className="demo-land__page" data-page>
          {IDS.map((id) => (
            <div key={id} className="demo-land__slot" style={{ height: `${MODULES[id]}%`, transform: `translateY(${((top(id) / MODULES[id]) * 100).toFixed(2)}%)` }}>
              <div className={`demo-land__part demo-land__part--${id}`} data-lift>
                {id === "opening" ? <><b>{line}</b><i /></> : null}
                {id === "reasons" ? <><span>Why it matters</span><span>What it does</span><span>How it feels</span></> : null}
                {id === "proof" ? <span>Real proof goes here, never invented</span> : null}
                {id === "offer" ? <><b>The offer</b><span>Said once, said plainly.</span></> : null}
                {id === "action" ? <em>{action}</em> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="demo-land__goals" role="group" aria-label="Goal of the page">
        <span>Goal</span>
        {GOALS.map((g, k) => (
          <button key={g.name} type="button" aria-pressed={k === goal} onClick={() => setGoal(k)}>
            {g.name}
          </button>
        ))}
      </div>
    </div>
  );
}
