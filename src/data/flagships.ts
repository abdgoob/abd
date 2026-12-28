import type { ProjectMedia, ProjectSlug } from "./types";

/**
 * The four flagship projects of the work chapter, each staged as its own scene.
 *
 * Every image here was captured from the live site (scripts/capture-flagships.mjs), and every
 * technology was verified in the project's own source imports, not its package list. CRAV and
 * McCann list Next.js only until more is confirmed.
 */

export type FlagshipSlug = "james-robbins" | "crav" | "prodwb" | "mccann-window";

export type Shot = ProjectMedia & { device: "desktop" | "mobile" };

/** A captured planner screen and where its primary button sits, as fractions of the image. */
export type StepShot = Shot & { step: string; hotspot: { x: number; y: number; w: number; h: number } };

export type FlagshipPreview =
  | { kind: "scroll"; device: "desktop" | "mobile"; tall: ProjectMedia }
  | { kind: "steps"; steps: readonly StepShot[]; tall: ProjectMedia };

export type Flagship = {
  slug: FlagshipSlug;
  scene: "exhibition" | "order-rail" | "session" | "window";
  /** Header and chrome over the scene. */
  tone: "dark" | "light";
  technologies: readonly string[];
  /** Every capture of the project, in the order the breakdown gallery shows them. */
  shots: readonly Shot[];
  preview: FlagshipPreview;
};

const D = (src: string, alt: string, label: string): Shot => ({ src, alt, label, width: 1600, height: 1000, device: "desktop" });
const M = (src: string, alt: string, label: string): Shot => ({ src, alt, label, width: 780, height: 1688, device: "mobile" });

const james = {
  landing: D(
    "/media/james-robbins/james-robbins-landing.webp",
    "James CD Robbins landing page: a sepia portrait beside the spaced serif name and the line “Images, objects, and worlds made tangible”",
    "Landing",
  ),
  grid: {
    src: "/media/james-robbins/james-robbins-cover.webp",
    alt: "James CD Robbins selected works grid of paintings and production design under the portrait header",
    label: "Selected works",
    width: 1093,
    height: 614,
    device: "desktop",
  } satisfies Shot,
  moment: D(
    "/media/james-robbins/james-robbins-moment.webp",
    "Film and television gallery showing the framed oil painting “A moment in time”, with the note on how it was made",
    "Film & television",
  ),
  fineArt: D(
    "/media/james-robbins/james-robbins-fine-art.webp",
    "Fine art section, “Curated paintings & drawings”, featuring the painting Miss Havisham: The Prequel in a gilded frame",
    "Fine art",
  ),
  about: D(
    "/media/james-robbins/james-robbins-about.webp",
    "About the artist section, “Some worlds are imagined, others observed”, over a dark painted backdrop",
    "About the artist",
  ),
  mobileLanding: M(
    "/media/james-robbins/james-robbins-mobile-landing.webp",
    "James CD Robbins landing page on a phone: the name, portrait and section links stacked",
    "Landing on mobile",
  ),
  mobileFineArt: M(
    "/media/james-robbins/james-robbins-mobile-fine-art.webp",
    "Fine art section on a phone with the framed painting and its print link",
    "Fine art on mobile",
  ),
};

const crav = {
  home: D("/media/crav/crav-home.webp", "CRAV home: “THE BURGER” in giant red type with a smashed burger over the CRAV logo", "Arrive"),
  story: D(
    "/media/crav/crav-home-story.webp",
    "CRAV signature burger section, “Juicy cheesy fully loaded”, with an Order now button and a strip of food photography",
    "Signature",
  ),
  menu: D("/media/crav/crav-burgers.webp", "CRAV burgers page: “Eat like you mean it” in mustard type over a close-up burger", "Menu"),
  spices: D("/media/crav/crav-spices.webp", "CRAV spices page: “Simple things done right” over a hand seasoning a dish", "Spices"),
  mobileHome: M("/media/crav/crav-mobile-home.webp", "CRAV home on a phone: the burger and the CRAV logo under “The burger”", "Home on mobile"),
  mobileMenu: M("/media/crav/crav-mobile-menu.webp", "CRAV burgers page on a phone, opening on “Eat like you mean it”", "Menu on mobile"),
};

const prodwb = {
  hero: D("/media/prodwb/prodwb-landing.webp", "PRODWB hero: a red, point-lit sculpted head above the giant PRODWB wordmark on black", "Hero"),
  works: D("/media/prodwb/prodwb-pink-eyes.webp", "PRODWB selected works: the PINK EYES release as a disc in the centre, between GEEKED and 30 FOR 30, with its track details", "Selected works"),
  vault: D("/media/prodwb/prodwb-vault.webp", "PRODWB beat vault: “The Vault.” above a searchable list of beats with licence buttons", "The Vault"),
  licensing: D(
    "/media/prodwb/prodwb-licensing.webp",
    "PRODWB licensing: “The License Machine.” beside a waveform and the non-exclusive licence terms",
    "Licensing",
  ),
  mobileHero: M("/media/prodwb/prodwb-mobile-hero.webp", "PRODWB hero on a phone: the red sculpted head above the wordmark", "Hero on mobile"),
};

const mccann = {
  desktop: D(
    "/media/mccann-window/mccann-window-desktop-home.webp",
    "McCann Window & Exteriors home: “Replacement windows designed around how you live” beside a photo of a stone house",
    "Home",
  ),
  home: M(
    "/media/mccann-window/mccann-window-mobile-home.webp",
    "McCann home on a phone with the “Start my free window plan” button",
    "Start",
  ),
  step1: M(
    "/media/mccann-window/mccann-window-step-1.webp",
    "Planner step 1, “What would you like to improve?”, with drafts, natural light and two rooms selected",
    "Your home",
  ),
  step2: M(
    "/media/mccann-window/mccann-window-step-2.webp",
    "Planner step 2, “Any preferences so far?”, with double-hung windows chosen and an optional photo upload",
    "Preferences & photo",
  ),
  step3: M(
    "/media/mccann-window/mccann-window-step-3.webp",
    "Planner step 3, “Where should McCann follow up?”, with the contact form empty",
    "Contact details",
  ),
};

const PRIMARY = { x: 0.329, y: 0.919, w: 0.627, h: 0.062 };

export const flagships: readonly Flagship[] = [
  {
    slug: "james-robbins",
    scene: "exhibition",
    tone: "dark",
    technologies: ["Next.js", "React", "TypeScript", "Tailwind CSS", "GSAP", "Lenis"],
    shots: [james.landing, james.grid, james.moment, james.fineArt, james.about, james.mobileLanding, james.mobileFineArt],
    preview: {
      kind: "scroll",
      device: "desktop",
      tall: {
        src: "/media/james-robbins/james-robbins-preview.webp",
        alt: "The first five screens of jamescdrobbins.com as a visitor scrolls them",
        label: "Scroll the real page",
        width: 1000,
        height: 3125,
      },
    },
  },
  {
    slug: "crav",
    scene: "order-rail",
    tone: "light",
    technologies: ["Next.js"],
    shots: [crav.home, crav.story, crav.menu, crav.spices, crav.mobileHome, crav.mobileMenu],
    preview: {
      kind: "scroll",
      device: "mobile",
      tall: {
        src: "/media/crav/crav-preview.webp",
        alt: "The first six screens of cravburgers.shop on a phone as a visitor scrolls them",
        label: "Scroll the real page",
        width: 520,
        height: 6750,
      },
    },
  },
  {
    slug: "prodwb",
    scene: "session",
    tone: "dark",
    technologies: ["Next.js", "React", "TypeScript", "Tailwind CSS", "GSAP", "Framer Motion", "Lenis", "OGL"],
    shots: [prodwb.hero, prodwb.works, prodwb.vault, prodwb.licensing, prodwb.mobileHero],
    preview: {
      kind: "scroll",
      device: "desktop",
      tall: {
        src: "/media/prodwb/prodwb-preview.webp",
        alt: "The first five screens of prodwb.vercel.app as a visitor scrolls them",
        label: "Scroll the real page",
        width: 1000,
        height: 3125,
      },
    },
  },
  {
    slug: "mccann-window",
    scene: "window",
    tone: "light",
    technologies: ["Next.js"],
    shots: [mccann.desktop, mccann.home, mccann.step1, mccann.step2, mccann.step3],
    preview: {
      kind: "steps",
      tall: {
        src: "/media/mccann-window/mccann-window-preview.webp",
        alt: "McCann home on a phone, scrolled from the “Start my free window plan” button to how the planner works",
        label: "Home, scrolled",
        width: 520,
        height: 3375,
      },
      steps: [
        { ...mccann.home, step: "Start", hotspot: { x: 0.051, y: 0.56, w: 0.897, h: 0.064 } },
        { ...mccann.step1, step: "Your home", hotspot: PRIMARY },
        { ...mccann.step2, step: "Preferences & photo", hotspot: { ...PRIMARY, w: 0.62 } },
        // The last screen's button would send the request: the preview stops here.
        { ...mccann.step3, step: "Contact details", hotspot: { ...PRIMARY, w: 0.677 } },
      ],
    },
  },
];

/** PRODWB's dithered twins, revealed clear as the playhead passes. */
export const prodwbDither = {
  hero: "/media/prodwb/prodwb-landing-dither.webp",
  works: "/media/prodwb/prodwb-pink-eyes-dither.webp",
  vault: "/media/prodwb/prodwb-vault-dither.webp",
} as const;

/** The scenes draw on these by name, so a reshuffle of `shots` never changes a composition. */
export const sceneShots = { james, crav, prodwb, mccann } as const;

/** The remaining projects, listed in the archive after the flagships. */
export const archiveSlugs: readonly ProjectSlug[] = ["vortex", "zens-den", "liberty-landscapes", "irish-house"];
