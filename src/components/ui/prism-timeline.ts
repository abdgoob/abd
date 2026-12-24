/**
 * Scroll timeline for the Prism showcase. Kept free of three.js so the track length can be
 * computed (and server-rendered) without loading the WebGL engine.
 */

/**
 * Relative weight of each beat. The weights set the pacing; the track itself is always
 * `PRISM_TRACK_VH` tall, so each beat gets its share of that length.
 */
export type PrismBeats = {
  opener: number
  perProject: number
  carouselHold: number
  /** Wipe, statement and portal zoom together. */
  statement: number
  perFeature: number
}

export const DEFAULT_BEATS: PrismBeats = { opener: 110, perProject: 50, carouselHold: 70, statement: 290, perFeature: 90 }

/** Scroll length of the whole chapter, in viewport heights, on every device. */
export const PRISM_TRACK_VH = 1500

type Range = readonly [number, number]

/**
 * Scroll timeline as fractions of the whole track, derived from the beat weights.
 * The statement beat keeps the original component's internal proportions (212 units).
 */
export function buildTimeline(projectCount: number, featureCount: number, lineCount: number, beats: PrismBeats) {
  const N = Math.max(1, projectCount)
  const F = Math.max(1, featureCount)
  const O = beats.opener
  const C0 = O * 1.25
  const C1 = C0 + beats.perProject * (N - 1)
  const hold = beats.carouselHold
  const W0 = C1 + hold
  const k = beats.statement / 212
  const S0 = W0 + 264 * k
  const total = S0 + beats.perFeature * F
  const f = (v: number) => v / total
  const r = (a: number, b: number): Range => [f(a), f(b)]
  return {
    total,
    heroT: r(0, O),
    heroOut: r(O * 0.55, O * 1.2),
    carIn: r(O * 0.6, C0),
    carousel: r(C0, C1),
    projectAt: (i: number) => f(C0 + beats.perProject * i),
    carOut: r(C1 + hold * 0.45, C1 + hold),
    gizmoOut: r(C1 + hold * 0.5, C1 + hold * 0.85),
    wipe: r(W0, W0 + 60 * k),
    prismEnd: f(W0 + 60 * k),
    line: (i: number): Range => r(W0 + (48 + 16 * i) * k, W0 + (80 + 16 * i) * k),
    note: r(W0 + (40 + 16 * lineCount) * k, W0 + (60 + 16 * lineCount) * k),
    copyOut: r(W0 + (68 + 16 * lineCount) * k, W0 + (92 + 16 * lineCount) * k),
    hole: r(W0 + 132 * k, W0 + 212 * k),
    portal: r(W0 + 124 * k, W0 + 236 * k),
    portalOn: f(W0 + 64 * k),
    carouselTint: f(W0 + 80 * k),
    showIn: r(W0 + 212 * k, S0),
    svcText: r(W0 + 240 * k, W0 + 272 * k),
    showcase: r(S0, total),
  }
}

export type Timeline = ReturnType<typeof buildTimeline>

/** Scroll track length in vh. Fixed, so pacing stays the same as projects are added. */
export function getPrismTrackLength() {
  return PRISM_TRACK_VH
}

