/**
 * Scroll timeline for the Prism showcase. Kept free of three.js so the track length can be
 * computed (and server-rendered) without loading the WebGL engine.
 */

/**
 * Relative weight of each beat, in timeline units. The track's length follows from them
 * (see `getPrismTrackLength`), so dropping a beat shortens the chapter instead of stretching the rest.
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

/** Viewport heights per timeline unit: the density the 1500vh, eight-project chapter was paced at. */
const VH_PER_UNIT = 1500 / 1188.6

type Range = readonly [number, number]

/**
 * Scroll timeline as fractions of the whole track, derived from the beat weights.
 * The statement beat keeps the original component's internal proportions (212 units).
 */
export function buildTimeline(projectCount: number, featureCount: number, lineCount: number, beats: PrismBeats) {
  const carousel = projectCount > 0
  const showcase = featureCount > 0
  const N = Math.max(1, projectCount)
  const F = Math.max(1, featureCount)
  const O = beats.opener
  // Without a carousel the opener hands straight to the statement sheet.
  const C0 = carousel ? O * 1.25 : O * 1.1
  const C1 = carousel ? C0 + beats.perProject * (N - 1) : C0
  const hold = carousel ? beats.carouselHold : 0
  const W0 = C1 + hold
  const k = beats.statement / 212
  const S0 = W0 + 264 * k
  // Without a showcase the track ends just after the portal has filled the frame.
  const total = showcase ? S0 + beats.perFeature * F : W0 + 250 * k
  const f = (v: number) => v / total
  const r = (a: number, b: number): Range => [f(a), f(b)]
  // A beat that has already played out before the track starts (alpha 0 throughout).
  const spent: Range = [-2, -1]
  return {
    total,
    heroT: r(0, O),
    heroOut: r(O * 0.55, O * 1.2),
    carIn: carousel ? r(O * 0.6, C0) : spent,
    carousel: carousel ? r(C0, C1) : spent,
    projectAt: (i: number) => f(C0 + beats.perProject * i),
    carOut: carousel ? r(C1 + hold * 0.45, C1 + hold) : spent,
    gizmoOut: carousel ? r(C1 + hold * 0.5, C1 + hold * 0.85) : r(O * 0.85, O * 1.1),
    wipe: r(W0, W0 + 60 * k),
    prismEnd: f(W0 + 60 * k),
    line: (i: number): Range => r(W0 + (48 + 16 * i) * k, W0 + (80 + 16 * i) * k),
    note: r(W0 + (40 + 16 * lineCount) * k, W0 + (60 + 16 * lineCount) * k),
    copyOut: r(W0 + (68 + 16 * lineCount) * k, W0 + (92 + 16 * lineCount) * k),
    hole: r(W0 + 132 * k, W0 + 212 * k),
    portal: r(W0 + 124 * k, W0 + 236 * k),
    portalOn: f(W0 + 64 * k),
    carouselTint: f(W0 + 80 * k),
    showIn: showcase ? r(W0 + 212 * k, S0) : ([2, 3] as Range),
    svcText: r(W0 + 240 * k, W0 + 272 * k),
    showcase: showcase ? r(S0, total) : ([2, 3] as Range),
    /** The frame settles on the exit colour while the portal finishes. */
    exit: r(W0 + 200 * k, W0 + 236 * k),
  }
}

export type Timeline = ReturnType<typeof buildTimeline>

/** Scroll track length in vh, at the chapter's established pacing. */
export function getPrismTrackLength(projectCount: number, featureCount: number, beats: Partial<PrismBeats> = {}) {
  return Math.round(buildTimeline(projectCount, featureCount, 0, { ...DEFAULT_BEATS, ...beats }).total * VH_PER_UNIT)
}

