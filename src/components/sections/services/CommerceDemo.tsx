"use client";

import Image from "next/image";
import { useImperativeHandle, useMemo, useRef, useState } from "react";
import { createWriter, glide, lerp, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

const FINISHES = [
  { id: "Violet", src: "/media/hero/glass-a.webp", swatch: "linear-gradient(135deg,#d9b8ff,#8a2be2 55%,#4a0a99)" },
  { id: "Bronze", src: "/media/finale/glass-a-bronze.webp", swatch: "linear-gradient(135deg,#f3dfbd,#a8844f 55%,#4d3819)" },
  { id: "Smoke", src: "/media/finale/glass-a-smoke.webp", swatch: "linear-gradient(135deg,#f4f3f6,#77757e 55%,#1f1e23)" },
] as const;
const SIZES = [
  { id: "S", scale: 0.74 },
  { id: "M", scale: 0.87 },
  { id: "L", scale: 1 },
] as const;

/** E-commerce: three pieces on a shelf, then the one picked opens into its options. */
export function CommerceDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const [finish, setFinish] = useState(0);
  const [size, setSize] = useState(2);
  const [bag, setBag] = useState(0);
  const state = useRef({ finish: 0, touched: false, t: 0 });

  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { put } = writer;
    const { t, finish } = state.current;
    const open = glide(seg(t, 0.14, 0.36));
    el.querySelectorAll<HTMLElement>("[data-piece]").forEach((piece, k) => {
      const on = k === finish;
      const from = (k - 1) * 29;
      put(piece, "--x", `${(on ? lerp(from, -19, open) : lerp(from, from * 1.25 - 19 * open, open)).toFixed(2)}cqw`);
      put(piece, "--s", (on ? lerp(0.56, 1, open) : lerp(0.56, 0.5, open)).toFixed(3));
      put(piece, "--turn", `${lerp(-16, 16, t).toFixed(2)}deg`);
      put(piece, "opacity", on ? "1" : (1 - open).toFixed(3));
    });
    put(el.querySelector("[data-shelf]"), "opacity", (1 - seg(open, 0, 0.5)).toFixed(3));
    const panel = el.querySelector<HTMLElement>("[data-panel]");
    const shown = seg(open, 0.45, 1);
    put(panel, "opacity", shown.toFixed(3));
    put(panel, "transform", `translate3d(${((1 - shown) * 1.6).toFixed(2)}rem,0,0)`);
    put(panel, "visibility", shown > 0 ? "inherit" : "hidden");
  };

  const pick = (k: number, touched: boolean) => {
    if (touched) state.current.touched = true;
    if (state.current.finish === k) return;
    state.current.finish = k;
    setFinish(k);
    draw();
  };

  useImperativeHandle(ref, (): DemoHandle => ({
    render(t) {
      state.current.t = t;
      if (!state.current.touched) pick(t < 0.6 ? 0 : t < 0.8 ? 1 : 2, false);
      draw();
    },
  }));

  return (
    <div ref={root} className="demo demo-shop">
      <div className="demo-shop__bar">
        <span>Object store</span>
        <span aria-live="polite">Bag {bag}</span>
      </div>
      {FINISHES.map((f, k) => (
        <div key={f.id} className="demo-shop__piece" data-piece>
          <div className="demo-shop__object" style={{ transform: `scale(${SIZES[size].scale})` }}>
            <Image src={f.src} alt={k === finish ? `Glass letter A in ${f.id.toLowerCase()}` : ""} width={579} height={532} sizes="(max-width: 767px) 60vw, 30vw" />
          </div>
        </div>
      ))}
      <div className="demo-shop__shelf" data-shelf aria-hidden="true">
        {FINISHES.map((f) => (
          <span key={f.id}>{f.id}</span>
        ))}
      </div>
      <div className="demo-shop__panel" data-panel>
        <p className="demo-shop__name">Glass A</p>
        <p className="demo-shop__finish">{FINISHES[finish].id} finish</p>
        <div className="demo-shop__row" role="group" aria-label="Finish">
          {FINISHES.map((f, k) => (
            <button key={f.id} type="button" className="demo-shop__swatch" style={{ background: f.swatch }} aria-label={f.id} aria-pressed={k === finish} onClick={() => pick(k, true)} />
          ))}
        </div>
        <div className="demo-shop__row" role="group" aria-label="Size">
          {SIZES.map((s, k) => (
            <button key={s.id} type="button" className="demo-shop__size" aria-pressed={k === size} onClick={() => setSize(k)}>
              {s.id}
            </button>
          ))}
        </div>
        <button type="button" className="demo-shop__add" onClick={() => setBag((n) => Math.min(99, n + 1))}>
          Add to bag
        </button>
      </div>
    </div>
  );
}
