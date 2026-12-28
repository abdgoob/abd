/**
 * The flagship stage's timeline: one pinned track split into scenes and the transitions between
 * them. Lengths are in vh of scroll (scaled by --k in CSS). Handovers are given room to breathe,
 * so they pass slower than the scenes they join.
 */

export type SceneCtx = { narrow: boolean; reduce: boolean };
export type SceneRender = (local: number, ctx: SceneCtx) => void;
export type SceneHandle = {
  /** Draws the scene at `local` (0..1 through its own segment). Pure: scrolling back plays it backwards. */
  render: SceneRender;
  /** Optional entrance flourish, driven by the incoming transition (`t` 0..1). */
  enter?: (t: number, ctx: SceneCtx) => void;
};

export type Segment = { id: string; len: number; kind: "scene" | "transition" };

export const SEGMENTS: readonly Segment[] = [
  { id: "james-robbins", len: 112, kind: "scene" },
  { id: "to-crav", len: 85, kind: "transition" },
  { id: "crav", len: 180, kind: "scene" },
  { id: "to-prodwb", len: 85, kind: "transition" },
  { id: "prodwb", len: 150, kind: "scene" },
  { id: "to-mccann-window", len: 95, kind: "transition" },
  { id: "mccann-window", len: 220, kind: "scene" },
  { id: "exit", len: 15, kind: "transition" },
];

export const TRACK_LEN = SEGMENTS.reduce((sum, s) => sum + s.len, 0);

/** Where a segment starts on the track, and how long it is (both in track units). */
export function segmentSpan(id: string) {
  let at = 0;
  for (const s of SEGMENTS) {
    if (s.id === id) return { at, len: s.len };
    at += s.len;
  }
  throw new Error(`unknown segment ${id}`);
}

/** Maps progress through the whole track (0..1) to a segment and the progress through it. */
export function segmentAt(p: number): { index: number; local: number } {
  const x = clamp01(p) * TRACK_LEN;
  let at = 0;
  for (let index = 0; index < SEGMENTS.length; index++) {
    const { len } = SEGMENTS[index];
    if (x < at + len || index === SEGMENTS.length - 1) return { index, local: clamp01((x - at) / len) };
    at += len;
  }
  return { index: SEGMENTS.length - 1, local: 1 };
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** The handovers' curve: never faster than 1.5x the scroll, so a wipe reads as a slide and not a cut. */
export const glide = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cached style writes: a property is only touched when its value changes. */
export function createWriter() {
  const written = new WeakMap<Element, Map<string, string>>();
  const put = (el: Element | null | undefined, prop: string, value: string) => {
    if (!el) return;
    let m = written.get(el);
    if (!m) {
      m = new Map();
      written.set(el, m);
    }
    if (m.get(prop) === value) return;
    m.set(prop, value);
    if (value) (el as HTMLElement).style.setProperty(prop, value);
    else (el as HTMLElement).style.removeProperty(prop);
  };
  const attr = (el: Element | null | undefined, name: string, value: string | null) => {
    if (!el) return;
    if (value === null) {
      if (el.hasAttribute(name)) el.removeAttribute(name);
    } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  };
  return { put, attr };
}

export type Writer = ReturnType<typeof createWriter>;

/** Active item along a run of `count` equal steps. */
export const stepAt = (local: number, count: number) => Math.min(count - 1, Math.floor(clamp01(local) * count));
