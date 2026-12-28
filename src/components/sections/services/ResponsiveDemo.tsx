"use client";

import { useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { createWriter, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

type Rect = readonly [number, number, number, number];
/** Where each part sits on a desktop, a tablet and a phone, as fractions of the screen. */
const PARTS: Record<string, readonly [Rect, Rect, Rect]> = {
  logo: [[0.05, 0.05, 0.3, 0.05], [0.06, 0.035, 0.5, 0.035], [0.08, 0.035, 0.6, 0.035]],
  links: [[0.6, 0.05, 0.35, 0.05], [0.5, 0.035, 0.44, 0.035], [0.4, 0.035, 0.52, 0.035]],
  menu: [[0.91, 0.05, 0.04, 0.05], [0.88, 0.035, 0.06, 0.035], [0.82, 0.035, 0.1, 0.035]],
  title: [[0.05, 0.18, 0.46, 0.27], [0.06, 0.11, 0.88, 0.15], [0.08, 0.105, 0.84, 0.17]],
  text: [[0.05, 0.47, 0.36, 0.1], [0.06, 0.27, 0.7, 0.07], [0.08, 0.285, 0.84, 0.09]],
  action: [[0.05, 0.6, 0.17, 0.08], [0.06, 0.355, 0.3, 0.05], [0.08, 0.39, 0.84, 0.065]],
  picture: [[0.55, 0.18, 0.4, 0.5], [0.06, 0.44, 0.88, 0.27], [0.08, 0.48, 0.84, 0.2]],
  one: [[0.05, 0.75, 0.28, 0.19], [0.06, 0.745, 0.28, 0.2], [0.08, 0.735, 0.6, 0.2]],
  two: [[0.36, 0.75, 0.28, 0.19], [0.36, 0.745, 0.28, 0.2], [0.71, 0.735, 0.6, 0.2]],
  three: [[0.67, 0.75, 0.28, 0.19], [0.66, 0.745, 0.28, 0.2], [1.34, 0.735, 0.6, 0.2]],
};
/** Type sizes as fractions of the screen's height. */
const TITLE = [0.094, 0.062, 0.058] as const;
const BODY = [0.032, 0.022, 0.024] as const;
const WIDTHS = [1440, 820, 390] as const;

const along = (v: number, k: readonly [number, number, number]) => (v < 0.5 ? lerp(k[0], k[1], v * 2) : lerp(k[1], k[2], v * 2 - 1));

/** Business websites: one page re-composing itself from a desktop to a phone. */
export function ResponsiveDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const box = useRef({ w: 1, h: 1 });
  const state = useRef({ v: 0, touched: false });

  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { put } = writer;
    const { v } = state.current;
    const { w, h } = box.current;
    const dw = Math.min(w * 0.92, h * 1.6 * 0.94);
    const fw = Math.min(along(v, [dw, h * 0.7, h * 0.47]), w * 0.92);
    const fh = along(v, [dw / 1.6, h * 0.94, h * 0.96]);
    const frame = el.querySelector<HTMLElement>("[data-frame]");
    put(frame, "width", `${fw.toFixed(1)}px`);
    put(frame, "height", `${fh.toFixed(1)}px`);
    put(frame, "border-radius", `${along(v, [6, 14, 24]).toFixed(1)}px`);
    put(frame, "--title", `${(fh * along(v, TITLE)).toFixed(2)}px`);
    put(frame, "--body", `${(fh * along(v, BODY)).toFixed(2)}px`);
    for (const [name, rects] of Object.entries(PARTS)) {
      const part = el.querySelector<HTMLElement>(`[data-part="${name}"]`);
      const at = (i: 0 | 1 | 2 | 3) => along(v, [rects[0][i], rects[1][i], rects[2][i]]);
      put(part, "transform", `translate3d(${(at(0) * fw).toFixed(1)}px,${(at(1) * fh).toFixed(1)}px,0)`);
      put(part, "width", `${(at(2) * fw).toFixed(1)}px`);
      put(part, "height", `${(at(3) * fh).toFixed(1)}px`);
    }
    const folded = seg(v, 0.36, 0.5);
    put(el.querySelector('[data-part="links"]'), "opacity", (1 - folded).toFixed(3));
    put(el.querySelector('[data-part="menu"]'), "opacity", folded.toFixed(3));
    const input = el.querySelector<HTMLInputElement>("input");
    const label = `${Math.round(along(v, WIDTHS))} px`;
    if (input) {
      if (!state.current.touched) input.value = String(Math.round(v * 100));
      if (input.getAttribute("aria-valuetext") !== label) input.setAttribute("aria-valuetext", label);
    }
    const out = el.querySelector("[data-width]");
    if (out && out.textContent !== label) out.textContent = label;
  };

  useEffect(() => {
    const room = root.current?.querySelector<HTMLElement>("[data-room]");
    if (!room) return;
    const ro = new ResizeObserver(() => {
      box.current = { w: room.clientWidth, h: room.clientHeight };
      draw();
    });
    ro.observe(room);
    return () => ro.disconnect();
  });

  useImperativeHandle(ref, (): DemoHandle => ({
    render(t) {
      if (state.current.touched) return;
      // Rests on each device for a moment instead of sliding through them.
      state.current.v = 0.5 * glide(seg(t, 0.16, 0.42)) + 0.5 * glide(seg(t, 0.54, 0.8));
      draw();
    },
    active(on) {
      if (!on) state.current.touched = false;
    },
  }));

  return (
    <div ref={root} className="demo demo-fit">
      <div className="demo-fit__room" data-room aria-hidden="true">
        <div className="demo-fit__frame" data-frame>
          <span data-part="logo" className="demo-fit__logo">Your business</span>
          <span data-part="links" className="demo-fit__links"><i>Work</i><i>About</i><i>Visit</i></span>
          <span data-part="menu" className="demo-fit__menu" />
          <span data-part="title" className="demo-fit__title">Good work, clearly explained.</span>
          <span data-part="text" className="demo-fit__text">What you do, who it is for and the next step, in that order.</span>
          <span data-part="action" className="demo-fit__action">Get in touch</span>
          <span data-part="picture" className="demo-fit__picture" />
          <span data-part="one" className="demo-fit__card">What we do</span>
          <span data-part="two" className="demo-fit__card">How it works</span>
          <span data-part="three" className="demo-fit__card">Questions</span>
        </div>
      </div>
      <label className="demo-fit__control">
        <span>Screen width</span>
        <input
          type="range"
          min={0}
          max={100}
          defaultValue={0}
          onInput={(event) => {
            state.current.touched = true;
            state.current.v = Number(event.currentTarget.value) / 100;
            draw();
          }}
        />
        <output data-width>1440 px</output>
      </label>
    </div>
  );
}
