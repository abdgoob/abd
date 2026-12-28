"use client";

/**
 * Contribution Skyline: a year of GitHub activity as a heat map that folds up into an
 * isometric skyline. Adapted from the 21st.dev "Contribution Skyline" component for this site:
 * scroll drives the scene (`setScene(morph, yaw)` from the section's frame loop) instead of a
 * timer and a 2D/3D toggle, colours come from the site's tokens, tall days are drawn as
 * buildings (floor lines and a stepped crown), and the caller says where the days come from.
 *
 * One scene, not two charts: every day is a box on a grid; the flat view is that grid seen
 * straight down, the skyline is the same grid seen from the corner, and each week's bars
 * rise in a wave from the oldest week to the newest as the camera swings between the two.
 */

import * as React from "react";
import {
  barHeight,
  camera,
  dayMs,
  easeInOutCubic,
  lerp,
  luminance,
  mixRGB,
  project,
  riseAt,
  smoothstep,
  type Cam,
  type RGB,
  type SkylineModel,
} from "./skyline-model";

export type SkylineHandle = {
  /**
   * morph: 0 flat heat map .. 1 skyline. yaw: camera swing in radians around the corner view.
   * focus: 0 frames the whole year .. 1 moves in on the weeks that have activity.
   */
  setScene: (morph: number, yaw: number, focus?: number) => void;
};

type ContributionSkylineProps = {
  model: SkylineModel;
  /** Four colours, lightest activity -> heaviest. */
  palette: readonly [string, string, string, string];
  unit?: string;
  /** Where the days come from, for the chart's accessible summary. */
  source?: string;
  /** Whether dates are read out with their year. */
  showYear?: boolean;
  /** A caption under the chart, before the hint. */
  note?: React.ReactNode;
  unitPlural?: string;
  locale?: string;
  heightScale?: number;
  /** Scene to draw before the first setScene (reduced motion keeps it). */
  initialMorph?: number;
  ref?: React.Ref<SkylineHandle>;
};

const FG_FALLBACK: RGB = [23, 21, 16];
const BG_FALLBACK: RGB = [247, 245, 239];

let probe: CanvasRenderingContext2D | null = null;
/** Any CSS colour -> sRGB, by letting the browser paint it. */
const toRGB = (color: string, fallback: RGB | null): RGB | null => {
  if (!probe) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    probe = c.getContext("2d", { willReadFrequently: true });
  }
  if (!probe) return fallback;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "rgba(0,0,0,0)";
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  if (d[3] < 8) return fallback;
  return [d[0], d[1], d[2]];
};

const rgb = (r: number, g: number, b: number) => "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + ")";

const pointInQuad = (p: Float32Array, o: number, x: number, y: number): boolean => {
  let sign = 0;
  for (let k = 0; k < 4; k++) {
    const ax = p[o + k * 2];
    const ay = p[o + k * 2 + 1];
    const bx = p[o + ((k + 1) % 4) * 2];
    const by = p[o + ((k + 1) % 4) * 2 + 1];
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(cross) < 1e-9) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return sign !== 0;
};

const quadPath = (ctx: CanvasRenderingContext2D, p: Float32Array, o: number, r: number) => {
  if (r < 0.8) {
    ctx.moveTo(p[o], p[o + 1]);
    ctx.lineTo(p[o + 2], p[o + 3]);
    ctx.lineTo(p[o + 4], p[o + 5]);
    ctx.lineTo(p[o + 6], p[o + 7]);
    ctx.closePath();
    return;
  }
  ctx.moveTo((p[o + 6] + p[o]) / 2, (p[o + 7] + p[o + 1]) / 2);
  for (let k = 0; k < 4; k++) {
    const b = (k + 1) % 4;
    ctx.arcTo(p[o + k * 2], p[o + k * 2 + 1], p[o + b * 2], p[o + b * 2 + 1], r);
  }
  ctx.closePath();
};

export function ContributionSkyline({
  model,
  palette,
  unit = "contribution",
  unitPlural,
  source = "on GitHub",
  showYear = true,
  note,
  locale = "en-US",
  heightScale = 1,
  initialMorph = 0,
  ref,
}: ContributionSkylineProps) {
  const [active, setActive] = React.useState(-1);
  const [legendLevel, setLegendLevel] = React.useState(-1);
  const [announce, setAnnounce] = React.useState("");
  const [swatches, setSwatches] = React.useState<string[]>(() => ["var(--stone)", ...palette]);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const tipRef = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<{ setScene: (m: number, y: number, f: number) => void; kick: () => void; tipWidth: (w: number) => void } | null>(null);

  const plural = unitPlural ?? unit + "s";
  const nf = React.useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const dfy = React.useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: showYear ? "numeric" : undefined, timeZone: "UTC" }), [locale, showYear]);
  const dfl = React.useMemo(() => new Intl.DateTimeFormat(locale, { weekday: showYear ? "long" : undefined, month: "long", day: "numeric", year: showYear ? "numeric" : undefined, timeZone: "UTC" }), [locale, showYear]);
  const noun = (n: number) => (n === 1 ? unit : plural);
  const describe = (i: number) => {
    const c = model.cells[i];
    if (!c) return "";
    return (c.count ? nf.format(c.count) + " " + noun(c.count) : "No " + plural) + " on " + dfl.format(dayMs(c.date));
  };

  // Everything the engine reads, refreshed every render so it never closes over stale props.
  const cfg = React.useRef({ model, palette, heightScale, legendLevel, initialMorph, setActive, setAnnounce, setSwatches, describe });
  // Runs after every render on purpose (no deps): it only copies the latest props for the engine.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    cfg.current = { model, palette, heightScale, legendLevel, initialMorph, setActive, setAnnounce, setSwatches, describe };
  });

  React.useImperativeHandle(ref, () => ({ setScene: (m, y, f = 0) => engine.current?.setScene(m, y, f) }), []);

  React.useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    if (!root || !stage || !canvas || !tip) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // scene
    let t = cfg.current.initialMorph;
    let yaw = 0;
    let focus = 0;
    // How visible the quiet weeks before the first activity still are (they fade as the camera moves in).
    let earlyAlpha = 1;
    let sortedFor = NaN;
    // layout
    let W = 0;
    let H = 0;
    let dpr = 1;
    let gutter = 30;
    let labelW = 30;
    let font = "400 10px Helvetica, Arial, sans-serif";
    // colours: [empty, l1, l2, l3, l4] x rgb
    const col = new Float32Array(15);
    let fg: RGB = FG_FALLBACK;
    let bg: RGB = BG_FALLBACK;
    // cells
    const m = cfg.current.model;
    const n = m.cells.length;
    const weeks = m.weeks;
    const wk = new Float32Array(n);
    const dy = new Float32Array(n);
    const lv = new Uint8Array(n);
    const hgt = new Float32Array(n);
    const crowned = new Uint8Array(n);
    const zs = new Float32Array(n);
    const hover = new Float32Array(n);
    const dim = new Float32Array(n);
    const polys = new Float32Array(n * 24);
    const faces = new Uint8Array(n);
    const plainDay = new Uint8Array(n);
    // Fill colours per level: top, left face, right face (precomputed; set on retheme).
    const fillTop: string[] = [];
    const fillA: string[] = [];
    const fillB: string[] = [];
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < n; i++) {
      const c = m.cells[i];
      wk[i] = c.week;
      dy[i] = c.day;
      lv[i] = c.level;
      crowned[i] = m.max > 0 && c.count >= m.max * 0.58 ? 1 : 0;
    }
    // The first week worth moving in on: two weeks before the first day with activity.
    let firstActive = -1;
    for (let i = 0; i < n; i++) if (m.cells[i].count > 0) { firstActive = m.cells[i].week; break; }
    const focusFrom = firstActive > 2 ? firstActive - 2 : 0;
    const months = m.months;
    const wf = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
    const weekdayRows: { day: number; label: string }[] = [];
    for (let d = 0; d < 7 && d < n; d++) {
      const dow = new Date(dayMs(m.cells[d].date)).getUTCDay();
      if (dow === 1 || dow === 3 || dow === 5) weekdayRows.push({ day: d, label: wf.format(dayMs(m.cells[d].date)) });
    }
    // interaction
    let hovered = -1;
    let pinned = -1;
    let activeIdx = -1;
    let tipW = 0;
    let raf = 0;
    let last = 0;

    const retheme = () => {
      const cs = getComputedStyle(root);
      fg = toRGB(cs.color, FG_FALLBACK) ?? FG_FALLBACK;
      bg = toRGB(cs.getPropertyValue("--skyline-bg").trim() || cs.backgroundColor, null) ?? (luminance(fg) > 0.5 ? [10, 10, 10] : BG_FALLBACK);
      font = "400 10px " + (cs.fontFamily || "sans-serif");
      const empty = mixRGB(bg, fg, luminance(bg) < 0.45 ? 0.11 : 0.075);
      const all: RGB[] = [empty, ...cfg.current.palette.map((c) => toRGB(c, FG_FALLBACK) ?? FG_FALLBACK)];
      for (let k = 0; k < 5; k++) for (let ch = 0; ch < 3; ch++) col[k * 3 + ch] = all[k][ch];
      for (let k = 0; k < 5; k++) {
        const [r, g, b] = all[k];
        fillTop[k] = rgb(r, g, b);
        fillA[k] = rgb(r * 0.84, g * 0.84, b * 0.84);
        fillB[k] = rgb(r * 0.68, g * 0.68, b * 0.68);
      }
      ctx.font = font;
      labelW = Math.ceil(Math.max(20, ...weekdayRows.map((r) => ctx.measureText(r.label).width))) + 8;
      cfg.current.setSwatches(all.map((c) => rgb(c[0], c[1], c[2])));
    };

    // Projected extent of the scene for camera e, with each bar at full height (e) or as risen.
    const extent = (cam: Cam, e: number, full: boolean, lo = 0) => {
      const w = lerp(0.78, 0.9, e);
      const off = (1 - w) / 2;
      let minx = Infinity;
      let maxx = -Infinity;
      let miny = Infinity;
      let maxy = -Infinity;
      const add = (x: number, y: number, z: number) => {
        const p = project(cam, x, y, z);
        if (p[0] < minx) minx = p[0];
        if (p[0] > maxx) maxx = p[0];
        if (p[1] < miny) miny = p[1];
        if (p[1] > maxy) maxy = p[1];
      };
      for (let i = 0; i < n; i++) {
        if (wk[i] < lo) continue;
        const x0 = wk[i] + off;
        const y0 = dy[i] + off;
        const z = (full ? hgt[i] * e : zs[i]) + (crowned[i] ? 1.5 * smoothstep(0.55, 0.95, e) : 0);
        add(x0, y0, z);
        add(x0 + w, y0, z);
        add(x0, y0 + w, z);
        add(x0 + w, y0 + w, 0);
        add(x0, y0 + w, 0);
        add(x0 + w, y0, 0);
      }
      // room for the month labels that run along the front edge in 3D
      add(lo, 7 + 1.5 * e, 0);
      add(weeks, 7 + 1.5 * e, 0);
      return { minx, maxx, miny, maxy };
    };

    // The room the host leaves for the chart (its container's height, less the legend row).
    const host = root.parentElement;
    const foot = root.querySelector<HTMLElement>(".skyline__foot");
    const roomFor = () => (host && host.clientHeight > 0 ? host.clientHeight - (foot?.offsetHeight ?? 0) - 12 : Infinity);
    let room = Infinity;

    const relayout = () => {
      const w = Math.round(stage.clientWidth);
      if (!w || !n) return;
      W = w;
      room = roomFor();
      // In a wide, shallow room the towers come down a little so the whole city can be larger.
      const squat = Math.max(0.6, Math.min(1, (3 * Math.min(room, W)) / W));
      for (let i = 0; i < n; i++) hgt[i] = barHeight(m.cells[i].count, m.max, cfg.current.heightScale * squat);
      // Narrow layouts give the weekday names' column to the grid; rows get too tight to label.
      gutter = W < 520 ? 0 : labelW;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const b2 = extent(camera(0), 0, true);
      const H2 = 20 + 4 + ((b2.maxy - b2.miny) / (b2.maxx - b2.minx)) * (W - gutter - 4);
      const b3 = extent(camera(1), 1, true);
      const natural = ((b3.maxy - b3.miny) / (b3.maxx - b3.minx)) * (W - 40) + 40;
      const H3 = Math.max(Math.min(natural, W * 0.8, 760), Math.min(natural, 220));
      // One fixed height for the whole morph: the scroll stage never relayouts while it plays.
      H = Math.ceil(Math.max(H2, Math.min(H3, room)));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      stage.style.height = H + "px";
      draw();
    };

    const draw = () => {
      if (!W || !n) return;
      const e = easeInOutCubic(t);
      const cam = camera(e, yaw * e, 0);
      for (let i = 0; i < n; i++) zs[i] = riseAt(t, wk[i], weeks, dy[i]) * hgt[i];
      // Framing: the whole year, then moving in on the weeks with activity as `focus` rises.
      // The quiet weeks before them fade out first, so the camera never crops a visible board.
      const early = focusFrom > 0 ? 1 - smoothstep(0, 0.22, focus) : 1;
      const frameIn = focusFrom > 0 ? smoothstep(0.15, 1, focus) : 0;
      earlyAlpha = early;
      let b = extent(cam, e, false);
      if (frameIn > 0.0001) {
        const near = extent(cam, e, false, focusFrom);
        b = {
          minx: lerp(b.minx, near.minx, frameIn),
          maxx: lerp(b.maxx, near.maxx, frameIn),
          miny: lerp(b.miny, near.miny, frameIn),
          maxy: lerp(b.maxy, near.maxy, frameIn),
        };
      }
      const pad = lerp(2, W < 520 ? 4 : 8, e);
      const left = pad + gutter * (1 - e);
      const top = pad + 20 * (1 - e);
      const aw = W - left - pad;
      const ah = H - top - pad;
      const bw = Math.max(1e-6, b.maxx - b.minx);
      const bh = Math.max(1e-6, b.maxy - b.miny);
      const s = Math.min(aw / bw, ah / bh);
      const ox = left + (aw - bw * s) / 2 - b.minx * s;
      const oy = top + (ah - bh * s) / 2 - b.miny * s;
      const { cs, sn, se, ce } = cam;
      const px = (x: number, y: number) => ox + (x * cs - y * sn) * s;
      const py = (x: number, y: number, z: number) => oy + ((x * sn + y * cs) * se - z * ce) * s;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Painter's order only changes with the camera's yaw.
      const key = Math.round(Math.atan2(sn, cs) * 1e4);
      if (key !== sortedFor) {
        order.sort((a, c) => (wk[a] + 0.5) * sn + (dy[a] + 0.5) * cs - ((wk[c] + 0.5) * sn + (dy[c] + 0.5) * cs));
        sortedFor = key;
      }

      const w = lerp(0.78, 0.9, e);
      const off = (1 - w) / 2;
      const radius = lerp(0.17, 0.03, e) * s;
      const outline = (1 - e) * 0.07;
      const lift = 0.7 * e;
      const ex = col[0];
      const ey = col[1];
      const ez = col[2];
      const outlineStyle = "rgba(" + fg[0] + "," + fg[1] + "," + fg[2] + "," + outline.toFixed(3) + ")";

      // Geometry for every day.
      for (let i = 0; i < n; i++) {
        const x0 = wk[i] + off;
        const y0 = dy[i] + off;
        const x1 = x0 + w;
        const y1 = y0 + w;
        const z = zs[i] + hover[i] * lift;
        const o = i * 24;
        // top
        polys[o] = px(x0, y0); polys[o + 1] = py(x0, y0, z);
        polys[o + 2] = px(x1, y0); polys[o + 3] = py(x1, y0, z);
        polys[o + 4] = px(x1, y1); polys[o + 5] = py(x1, y1, z);
        polys[o + 6] = px(x0, y1); polys[o + 7] = py(x0, y1, z);
        // +y face (left on screen)
        polys[o + 8] = px(x0, y1); polys[o + 9] = py(x0, y1, 0);
        polys[o + 10] = px(x1, y1); polys[o + 11] = py(x1, y1, 0);
        polys[o + 12] = polys[o + 4]; polys[o + 13] = polys[o + 5];
        polys[o + 14] = polys[o + 6]; polys[o + 15] = polys[o + 7];
        // +x face (right on screen)
        polys[o + 16] = px(x1, y0); polys[o + 17] = py(x1, y0, 0);
        polys[o + 18] = polys[o + 10]; polys[o + 19] = polys[o + 11];
        polys[o + 20] = polys[o + 4]; polys[o + 21] = polys[o + 5];
        polys[o + 22] = polys[o + 2]; polys[o + 23] = polys[o + 3];

        const tall = z * ce * s;
        let f = 0;
        if (tall > 0.35 && w * cs * s > 0.35) f |= 1;
        if (tall > 0.35 && w * sn * s > 0.35) f |= 2;
        faces[i] = f;
      }

      // Days of one level share a colour, so they are filled as one path per face: a few fills
      // a frame instead of one per box. Flat, nothing overlaps; as a skyline only the empty days
      // (thin slabs that cannot hide anything) are batched. Days that stand out (activity, hover,
      // legend dimming) are then drawn one by one in painter's order on top.
      const flat = e < 0.02;
      // plainDay: 0 drawn alone, 1 batched, 2 batched with the fading quiet weeks.
      for (let i = 0; i < n; i++) plainDay[i] = hover[i] <= 0.002 && dim[i] <= 0.002 && (flat || lv[i] === 0) ? (wk[i] < focusFrom ? 2 : 1) : 0;
      for (const pass of [2, 1] as const) {
      if (pass === 2 && early < 0.004) continue;
      ctx.globalAlpha = pass === 2 ? early : 1;
      for (let L = 0; L < 5; L++) {
        for (const [face, at, fill] of [[1, 8, fillA], [2, 16, fillB]] as const) {
          let any = false;
          ctx.beginPath();
          for (let i = 0; i < n; i++) {
            if (plainDay[i] !== pass || lv[i] !== L || !(faces[i] & face)) continue;
            quadPath(ctx, polys, i * 24 + at, 0);
            any = true;
          }
          if (any) {
            ctx.fillStyle = fill[L];
            ctx.fill();
          }
        }
        let any = false;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          if (plainDay[i] !== pass || lv[i] !== L) continue;
          quadPath(ctx, polys, i * 24, radius);
          any = true;
        }
        if (any) {
          ctx.fillStyle = fillTop[L];
          ctx.fill();
          if (outline > 0.004) {
            ctx.strokeStyle = outlineStyle;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      }
      ctx.globalAlpha = 1;

      // Architecture comes in with the skyline: flat, a day is just its square.
      const detail = smoothstep(0.55, 0.95, e);
      const floor = 0.62;
      const quad = (points: readonly (readonly [number, number, number])[], fill: string) => {
        ctx.beginPath();
        points.forEach(([x, y, z], c) => (c ? ctx.lineTo(px(x, y), py(x, y, z)) : ctx.moveTo(px(x, y), py(x, y, z))));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };

      for (let k = 0; k < n; k++) {
        const i = order[k];
        if (plainDay[i]) continue;
        const alpha = wk[i] < focusFrom ? early : 1;
        if (alpha < 0.004) continue;
        ctx.globalAlpha = alpha;
        const o = i * 24;
        const f = faces[i];
        const L = lv[i] * 3;
        let r = col[L];
        let g = col[L + 1];
        let bl = col[L + 2];
        const d = dim[i];
        if (d > 0.002) {
          r += (ex - r) * 0.72 * d;
          g += (ey - g) * 0.72 * d;
          bl += (ez - bl) * 0.72 * d;
        }
        const hv = hover[i];
        if (hv > 0.002) {
          const mix = 0.16 * hv;
          r += (fg[0] - r) * mix;
          g += (fg[1] - g) * mix;
          bl += (fg[2] - bl) * mix;
        }
        if (f & 1) {
          ctx.beginPath();
          quadPath(ctx, polys, o + 8, 0);
          ctx.fillStyle = rgb(r * 0.84, g * 0.84, bl * 0.84);
          ctx.fill();
        }
        if (f & 2) {
          ctx.beginPath();
          quadPath(ctx, polys, o + 16, 0);
          ctx.fillStyle = rgb(r * 0.68, g * 0.68, bl * 0.68);
          ctx.fill();
        }
        ctx.beginPath();
        quadPath(ctx, polys, o, radius);
        ctx.fillStyle = rgb(r, g, bl);
        ctx.fill();
        if (outline > 0.004) {
          ctx.strokeStyle = outlineStyle;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        const z = zs[i] + hover[i] * lift;
        if (detail > 0.01 && z > 1.2 && floor * ce * s > 2.2) {
          const x0 = wk[i] + off;
          const y0 = dy[i] + off;
          const x1 = x0 + w;
          const y1 = y0 + w;
          // Floors: one hairline per storey, wrapped round both faces in a single stroke.
          ctx.beginPath();
          for (let h = floor; h < z - 0.2; h += floor) {
            ctx.moveTo(px(x0, y1), py(x0, y1, h));
            ctx.lineTo(px(x1, y1), py(x1, y1, h));
            ctx.lineTo(px(x1, y0), py(x1, y0, h));
          }
          ctx.strokeStyle = "rgba(" + bg[0] + "," + bg[1] + "," + bg[2] + "," + (0.26 * detail).toFixed(3) + ")";
          ctx.lineWidth = 0.8;
          ctx.stroke();
          // Skyscrapers step in to a crown.
          if (crowned[i]) {
            for (const [inset, from, to] of [[0.17, 0, 0.75], [0.33, 0.75, 1.5]] as const) {
              const a0 = x0 + inset * w;
              const a1 = x1 - inset * w;
              const b0 = y0 + inset * w;
              const b1 = y1 - inset * w;
              const lo = z + from * detail;
              const hi = z + to * detail;
              quad([[a0, b1, lo], [a1, b1, lo], [a1, b1, hi], [a0, b1, hi]], rgb(r * 0.84, g * 0.84, bl * 0.84));
              quad([[a1, b0, lo], [a1, b1, lo], [a1, b1, hi], [a1, b0, hi]], rgb(r * 0.68, g * 0.68, bl * 0.68));
              quad([[a0, b0, hi], [a1, b0, hi], [a1, b1, hi], [a0, b1, hi]], rgb(r + (bg[0] - r) * 0.14, g + (bg[1] - g) * 0.14, bl + (bg[2] - bl) * 0.14));
            }
          }
        }
        if (hv > 0.02) {
          ctx.beginPath();
          quadPath(ctx, polys, o, radius);
          ctx.strokeStyle = "rgba(" + fg[0] + "," + fg[1] + "," + fg[2] + "," + (0.85 * hv).toFixed(3) + ")";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Labels: along the top and left when flat, along the front edge as a skyline. They fade.
      const muted = mixRGB(bg, fg, 0.55);
      const mutedRgb = Math.round(muted[0]) + "," + Math.round(muted[1]) + "," + Math.round(muted[2]);
      ctx.font = font;
      const a2 = 1 - smoothstep(0, 0.4, e);
      const a3 = smoothstep(0.62, 1, e);
      if (a2 > 0.004) {
        ctx.fillStyle = "rgba(" + mutedRgb + "," + a2.toFixed(3) + ")";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        let edge = -Infinity;
        for (const mo of months) {
          const x = px(mo.week + off, -0.3);
          const tw = ctx.measureText(mo.label).width;
          if (x < edge || x + tw > W) continue;
          ctx.fillText(mo.label, x, py(mo.week + off, -0.3, 0) - 3);
          edge = x + tw + 6;
        }
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        if (gutter > 0) for (const row of weekdayRows) ctx.fillText(row.label, px(0, row.day + 0.5) - 6, py(0, row.day + 0.5, 0));
      }
      if (a3 > 0.004) {
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        let edge = -Infinity;
        for (const mo of months) {
          const la = a3 * (mo.week < focusFrom ? early : 1);
          if (la < 0.004) continue;
          ctx.fillStyle = "rgba(" + mutedRgb + "," + la.toFixed(3) + ")";
          const x = px(mo.week + 0.5, 7.3);
          const tw = ctx.measureText(mo.label).width;
          if (x < edge || x + tw > W) continue;
          ctx.fillText(mo.label, x, py(mo.week + 0.5, 7.3, 0) + 2);
          edge = x + tw + 10;
        }
      }

      // The tooltip rides the active day through the morph.
      if (activeIdx >= 0 && activeIdx < n) {
        const i = activeIdx;
        const z = zs[i] + hover[i] * lift;
        const tx = px(wk[i] + 0.5, dy[i] + 0.5);
        const ty = Math.min(py(wk[i] + off, dy[i] + off, z), py(wk[i] + off + w, dy[i] + off, z), py(wk[i] + off, dy[i] + off + w, z));
        const half = tipW / 2;
        const cx = Math.min(W - half - 2, Math.max(half + 2, tx));
        tip.style.transform = "translate(" + (cx - half).toFixed(1) + "px," + (ty - 8).toFixed(1) + "px) translateY(-100%)";
        tip.style.setProperty("--arrow", (tx - cx + half).toFixed(1) + "px");
      }
    };

    // Hover and legend highlights ease in and out; the scene itself follows the scroll.
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let moving = false;
      const kh = 1 - Math.exp(-dt * 16);
      const kd = 1 - Math.exp(-dt * 10);
      const leg = cfg.current.legendLevel;
      for (let i = 0; i < n; i++) {
        const hg = i === activeIdx ? 1 : 0;
        const dg = leg >= 0 && lv[i] !== leg ? 1 : 0;
        const h = hover[i];
        const d = dim[i];
        if (h !== hg) {
          hover[i] = Math.abs(hg - h) < 0.003 ? hg : h + (hg - h) * kh;
          moving = true;
        }
        if (d !== dg) {
          dim[i] = Math.abs(dg - d) < 0.003 ? dg : d + (dg - d) * kd;
          moving = true;
        }
      }
      draw();
      if (moving) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const refreshActive = () => {
      const next = hovered >= 0 ? hovered : pinned;
      if (next === activeIdx) return;
      activeIdx = next;
      cfg.current.setActive(next);
      kick();
    };

    const hit = (x: number, y: number): number => {
      for (let k = n - 1; k >= 0; k--) {
        const i = order[k];
        if (wk[i] < focusFrom && earlyAlpha < 0.5) continue;
        const o = i * 24;
        if (pointInQuad(polys, o, x, y)) return i;
        if (faces[i] & 1 && pointInQuad(polys, o + 8, x, y)) return i;
        if (faces[i] & 2 && pointInQuad(polys, o + 16, x, y)) return i;
      }
      return -1;
    };

    const local = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top] as const;
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const [x, y] = local(ev);
      const i = hit(x, y);
      if (i !== hovered) {
        hovered = i;
        refreshActive();
      }
      canvas.style.cursor = i >= 0 ? "pointer" : "default";
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const [x, y] = local(ev);
      const i = hit(x, y);
      pinned = i === pinned ? -1 : i;
      if (ev.pointerType !== "mouse") hovered = -1;
      refreshActive();
    };
    const onLeave = () => {
      hovered = -1;
      refreshActive();
    };
    const onKey = (ev: KeyboardEvent) => {
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Escape"];
      if (!keys.includes(ev.key) || !n) return;
      ev.preventDefault();
      if (ev.key === "Escape") {
        pinned = -1;
        hovered = -1;
        refreshActive();
        return;
      }
      let i = pinned >= 0 ? pinned : activeIdx >= 0 ? activeIdx : n - 1;
      if (pinned >= 0 || activeIdx >= 0) {
        if (ev.key === "ArrowLeft") i -= 7;
        if (ev.key === "ArrowRight") i += 7;
        if (ev.key === "ArrowUp") i -= 1;
        if (ev.key === "ArrowDown") i += 1;
        if (ev.key === "Home") i = 0;
        if (ev.key === "End") i = n - 1;
      }
      i = Math.max(0, Math.min(n - 1, i));
      pinned = i;
      hovered = -1;
      refreshActive();
      cfg.current.setAnnounce(cfg.current.describe(i));
    };
    const onBlur = () => {
      pinned = -1;
      refreshActive();
    };

    retheme();
    relayout();

    const ro = new ResizeObserver(() => {
      if (Math.round(stage.clientWidth) !== W || Math.abs(roomFor() - room) > 1) relayout();
    });
    ro.observe(stage);
    if (host) ro.observe(host);

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("keydown", onKey);
    canvas.addEventListener("blur", onBlur);

    engine.current = {
      // Called from the section's frame loop: draw now, in the same frame, only on change.
      setScene: (morph, swing, near) => {
        if (Math.abs(morph - t) < 1e-4 && Math.abs(swing - yaw) < 1e-5 && Math.abs(near - focus) < 1e-4) return;
        t = morph;
        yaw = swing;
        focus = near;
        draw();
      },
      kick,
      tipWidth: (w) => {
        tipW = w;
        draw();
      },
    };

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("blur", onBlur);
      engine.current = null;
    };
    // The engine reads everything else through cfg; it is built once per model.
  }, [model, locale]);

  React.useEffect(() => {
    engine.current?.kick();
  }, [legendLevel]);

  // The tooltip's width keeps it inside the chart; measure it when its text changes.
  React.useLayoutEffect(() => {
    const tip = tipRef.current;
    if (tip && active >= 0) engine.current?.tipWidth(tip.offsetWidth);
  }, [active, model]);

  const { stats } = model;
  const levelNames = ["No " + plural, "Light", "Moderate", "Heavy", "Heaviest"];
  const range = stats.first && stats.last ? dfy.format(dayMs(stats.first)) + " to " + dfy.format(dayMs(stats.last)) : "";
  const activeCell = active >= 0 ? model.cells[active] : undefined;

  return (
    <div ref={rootRef} className="skyline">
      <div className="skyline__frame">
        <div ref={stageRef} className="skyline__stage">
          <canvas
            ref={canvasRef}
            tabIndex={0}
            role="img"
            aria-label={
              nf.format(stats.total) + " " + noun(stats.total) + " " + source + " from " + range +
              ", drawn as a heat map that rises into a skyline. Use the arrow keys to read individual days."
            }
            className="skyline__canvas"
          />
        </div>
        <div ref={tipRef} role="tooltip" aria-hidden={active < 0} className="skyline__tip" data-on={active >= 0 ? "" : undefined}>
          {activeCell ? (
            <>
              <strong>{activeCell.count ? nf.format(activeCell.count) + " " + noun(activeCell.count) : "No " + plural}</strong>
              <span> on {dfy.format(dayMs(activeCell.date))}</span>
            </>
          ) : (
            " "
          )}
        </div>
      </div>

      <div className="skyline__foot">
        {note}
        <span className="skyline__hint">Hover a day for details · arrow keys to explore</span>
        <div className="skyline__legend" onMouseLeave={() => setLegendLevel(-1)}>
          <span>Less</span>
          {swatches.map((c, i) => (
            <button
              key={i}
              type="button"
              aria-label={"Highlight " + levelNames[i].toLowerCase() + " days"}
              aria-pressed={legendLevel === i}
              title={levelNames[i]}
              onMouseEnter={() => setLegendLevel(i)}
              onFocus={() => setLegendLevel(i)}
              onBlur={() => setLegendLevel(-1)}
              onClick={() => setLegendLevel((l) => (l === i ? -1 : i))}
              style={{ background: c }}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
