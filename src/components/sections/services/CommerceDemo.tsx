"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createWriter, glide, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

/** `word` is the poster word's size in cqw: each one fills the frame, whatever its length. */
const FINISHES = [
  { id: "Violet", src: "/media/hero/glass-a.webp", swatch: "linear-gradient(135deg,#dcbcff,#8a2be2 55%,#4a0a99)", word: 21 },
  { id: "Ice", src: "/media/finale/glass-a-ice.webp", swatch: "linear-gradient(135deg,#d3f3ff,#2f9be8 55%,#0a4a94)", word: 37 },
  { id: "Rose", src: "/media/finale/glass-a-rose.webp", swatch: "linear-gradient(135deg,#ffd3e2,#e83d7c 55%,#8f0a43)", word: 27 },
] as const;
const COUNT = FINISHES.length;
const SIZES = [
  { id: "S", scale: 0.8 },
  { id: "M", scale: 0.9 },
  { id: "L", scale: 1 },
] as const;

/** Signed distance from the finish in hand, the short way round: the shelf is a loop. */
const away = (k: number, at: number) => {
  const d = (((k - at) % COUNT) + COUNT) % COUNT;
  return d > COUNT / 2 ? d - COUNT : d;
};

/** E-commerce: one piece fills the window, and its colour changes the whole shop. */
export function CommerceDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const writer = useMemo(() => createWriter(), []);
  const [finish, setFinish] = useState(0);
  const [size, setSize] = useState(2);
  const [bag, setBag] = useState(0);
  const state = useRef({ finish: 0, touched: false, t: 0, at: 0, raf: 0 });

  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { put } = writer;
    const { t, at } = state.current;
    const rooms = el.querySelectorAll<HTMLElement>("[data-room]");
    const words = el.querySelectorAll<HTMLElement>("[data-word]");
    el.querySelectorAll<HTMLElement>("[data-piece]").forEach((piece, k) => {
      const d = away(k, at);
      const far = Math.min(1, Math.abs(d));
      put(rooms[k], "opacity", (1 - far).toFixed(3));
      put(words[k], "transform", `translate3d(${(d * 104).toFixed(2)}cqw,0,0)`);
      put(words[k], "visibility", far < 1 ? "inherit" : "hidden");
      put(piece, "--x", `${(d * 52).toFixed(2)}cqw`);
      put(piece, "--s", (1 - 0.42 * far).toFixed(3));
      put(piece, "--turn", `${((t - 0.5) * 26 - d * 34).toFixed(2)}deg`);
      put(piece, "opacity", (1 - seg(Math.abs(d), 1.1, 1.45)).toFixed(3));
      put(piece, "z-index", far < 0.5 ? "2" : "1");
    });
  };

  const show = (k: number) => {
    if (state.current.finish === k) return;
    state.current.finish = k;
    setFinish(k);
  };

  /** Picked by hand: it glides there on its own clock, and the scroll no longer decides. */
  const pick = (k: number) => {
    const s = state.current;
    s.touched = true;
    show(k);
    cancelAnimationFrame(s.raf);
    const from = s.at;
    const by = away(k, from);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      s.at = k;
      draw();
      return;
    }
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const p = Math.min(1, (now - start) / 700);
      s.at = p < 1 ? from + by * glide(p) : k;
      draw();
      if (p < 1) s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const held = state.current;
    draw();
    return () => cancelAnimationFrame(held.raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first paint; the chapter draws after that
  }, []);

  useImperativeHandle(ref, (): DemoHandle => ({
    render(t) {
      const s = state.current;
      s.t = t;
      if (!s.touched) {
        s.at = glide(seg(t, 0.3, 0.46)) + glide(seg(t, 0.62, 0.78));
        show(Math.round(s.at));
      }
      draw();
    },
  }));

  return (
    <div ref={root} className="demo demo-shop">
      {FINISHES.map((f) => (
        <span key={f.id} className={`demo-shop__room demo-shop__room--${f.id.toLowerCase()}`} data-room aria-hidden="true" />
      ))}
      {FINISHES.map((f) => (
        <span key={f.id} className="demo-shop__word" data-word aria-hidden="true" style={{ "--word": `${f.word}cqw` } as React.CSSProperties}>
          {f.id}
        </span>
      ))}
      {FINISHES.map((f, k) => (
        <div key={f.id} className="demo-shop__piece" data-piece>
          <div className="demo-shop__object" style={{ transform: `scale(${SIZES[size].scale})` }}>
            <Image src={f.src} alt={k === finish ? `Glass letter A in ${f.id.toLowerCase()}` : ""} width={579} height={532} sizes="(max-width: 767px) 60vw, 30vw" loading="eager" fetchPriority="low" />
          </div>
        </div>
      ))}
      <p className="demo-shop__bag" aria-live="polite">
        Bag <span>{bag}</span>
      </p>
      <div className="demo-shop__panel">
        <div className="demo-shop__title">
          <p className="demo-shop__name">Glass A</p>
          <p className="demo-shop__finish">{FINISHES[finish].id} finish</p>
        </div>
        <div className="demo-shop__row" role="group" aria-label="Finish">
          {FINISHES.map((f, k) => (
            <button key={f.id} type="button" className="demo-shop__swatch" style={{ background: f.swatch }} aria-label={f.id} aria-pressed={k === finish} onClick={() => pick(k)} />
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
