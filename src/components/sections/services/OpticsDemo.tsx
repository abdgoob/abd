"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { glide, seg } from "@/components/work/flagships/stage-loop";
import type { DemoHandle, DemoProps } from "./demo";

/** The glass A's own outline and counter (see glass-a.ts), 297 x 273. */
const OUTER = [[102, 0], [195, 0], [297, 273], [210, 273], [199, 225], [98, 225], [87, 273], [0, 273]] as const;
const COUNTER = [[148.5, 70], [180, 170], [117, 170]] as const;
const COLS = 150;
const ROWS = 140;
const PAD = 14;

/** A height map of the letter with softened shoulders: how far the glass bends what is behind it. */
function buildRelief() {
  const map = new Float32Array(COLS * ROWS);
  const canvas = document.createElement("canvas");
  canvas.width = COLS;
  canvas.height = ROWS;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return map;
  for (const shape of [OUTER, COUNTER]) {
    shape.forEach(([x, y], k) => {
      const at = [PAD + (x / 297) * (COLS - PAD * 2), PAD + (y / 273) * (ROWS - PAD * 2)] as const;
      if (k) g.lineTo(...at);
      else g.moveTo(...at);
    });
    g.closePath();
  }
  g.fill("evenodd");
  const pixels = g.getImageData(0, 0, COLS, ROWS).data;
  for (let k = 0; k < map.length; k++) map[k] = pixels[k * 4 + 3] / 255;
  // Three soft passes along the rows, then down the columns.
  for (const stride of [1, COLS])
    for (let pass = 0; pass < 3; pass++)
      for (let k = stride, before = map[0]; k < map.length - stride; k++) {
        if (stride === 1) {
          const here = map[k];
          map[k] = (before + here + map[k + 1]) / 3;
          before = here;
        } else map[k] = (map[k - stride] + map[k] * 2 + map[k + stride]) / 4;
      }
  return map;
}

/** White light with its two edges: they only part from it where the glass bends them. */
const LIGHT = [
  { color: "#8a2bf0", bend: 1.26 },
  { color: "#a8844f", bend: 0.78 },
  { color: "#ebe5d6", bend: 1 },
] as const;

/**
 * Custom web experiences: straight lines of light and a letter that is never drawn, only seen by
 * how it bends them. Canvas 2D, so it is the same on every device; it runs only while on stage.
 */
export function OpticsDemo({ ref }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<DemoHandle | null>(null);

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    const g = canvas?.getContext("2d");
    if (!el || !canvas || !g) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let relief: Float32Array | null = null;
    let w = 0;
    let h = 0;
    let t = 0;
    let raf = 0;
    let on = false;
    // The visitor's lens: where it is, where it wants to be, and whether a pointer holds it.
    const lens = { x: 0.3, y: 0.4, tx: 0.3, ty: 0.4, held: false };

    const paint = (now: number) => {
      raf = 0;
      if (!w || !h) return;
      relief ??= buildRelief();
      const map = relief;
      if (!lens.held) {
        lens.tx = 0.5 + 0.34 * Math.cos(now / 2600);
        lens.ty = 0.5 + 0.3 * Math.sin(now / 1900);
      }
      lens.x += (lens.tx - lens.x) * 0.09;
      lens.y += (lens.ty - lens.y) * 0.09;
      g.fillStyle = "#0b0a08";
      g.fillRect(0, 0, w, h);
      g.lineWidth = 1.35;
      const gap = Math.max(7, h / 50);
      const step = w < 500 ? 7 : 5;
      const size = Math.min(h * 0.86, w * 0.8);
      const left = (w - size * 1.088) / 2;
      const top = (h - size) / 2;
      const kx = (COLS - PAD * 2) / (size * 1.088);
      const ky = (ROWS - PAD * 2) / size;
      const depth = gap * 2.5 * glide(seg(t, 0.02, 0.34));
      const lx = lens.x * w;
      const ly = lens.y * h;
      const reach = Math.min(w, h) * 0.2;
      const r2 = 1.6 / (reach * reach);
      const sway = (lens.x - 0.5) * 3 + PAD;
      const paths = LIGHT.map(() => new Path2D());
      for (let y = -gap * 2; y < h + gap * 4; y += gap) {
        const r = Math.round((y - top) * ky + PAD);
        const row = r >= 0 && r < ROWS ? r * COLS : -1;
        const dy = y - ly;
        for (let x = 0; x <= w + step; x += step) {
          const c = Math.round((x - left) * kx + sway);
          const rise = row >= 0 && c >= 0 && c < COLS ? map[row + c] : 0;
          const far = ((x - lx) * (x - lx) + dy * dy) * r2;
          // One displacement for all three lights; each only follows it by a different amount.
          const shift = (far < 6 ? Math.exp(-far) * dy * 0.62 : 0) - depth * rise;
          for (let k = 0; k < LIGHT.length; k++) {
            if (x) paths[k].lineTo(x, y + shift * LIGHT[k].bend);
            else paths[k].moveTo(x, y + shift * LIGHT[k].bend);
          }
        }
      }
      LIGHT.forEach(({ color }, k) => {
        g.strokeStyle = color;
        g.stroke(paths[k]);
      });
      if (on && !still.matches) raf = requestAnimationFrame(paint);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = el.clientWidth;
      h = el.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (on) wake();
    });
    ro.observe(el);
    // The relief is worked out while the page is idle, never in the middle of a scroll.
    const prepare = () => void (relief ??= buildRelief());
    const idle = "requestIdleCallback" in window ? window.requestIdleCallback(prepare) : 0;
    const move = (event: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      lens.held = true;
      lens.tx = (event.clientX - r.left) / r.width;
      lens.ty = (event.clientY - r.top) / r.height;
      if (on) wake();
    };
    const leave = () => {
      lens.held = false;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);
    el.addEventListener("pointerleave", leave);
    api.current = {
      render(next) {
        t = next;
        if (on) wake();
      },
      active(next) {
        on = next;
        if (on) wake();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
    };
    return () => {
      cancelAnimationFrame(raf);
      if (idle) window.cancelIdleCallback(idle);
      ro.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("pointerleave", leave);
      api.current = null;
    };
  }, []);

  useImperativeHandle(ref, (): DemoHandle => ({
    render: (t) => api.current?.render(t),
    active: (on) => api.current?.active?.(on),
  }));

  return (
    <div ref={root} className="demo demo-optics">
      <canvas role="img" aria-label="Horizontal lines of light bending around an invisible letter A" />
    </div>
  );
}
