/** Hero scroll choreography shared by ScrollMotion (DOM) and the glass A (WebGL). */

/** The hero lags the scroll by this fraction of its height (GSAP yPercent 0 -> 42). */
export const HERO_PARALLAX = 0.42;

/** Hero scroll progress at which the A has lifted clear of the word and the avatar. */
export const GLASS_LIFT_END = 0.2;

/** Scroll distance (in viewport heights) over which the hero's A hands over to the chapter's. */
export const GLASS_HANDOFF_VH = 0.12;
