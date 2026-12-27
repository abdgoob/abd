# Selected Work v2 (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the WebGL carousel and showcase with four art-directed flagship scenes (James, CRAV, PRODWB, McCann) on one pinned DOM stage, plus a project dialog and an archive. The prism opener, the Approach sheet and the portal stay.

**Architecture:** The three.js engine keeps the opener, the Approach sheet and the portal. Its timeline drops the carousel and showcase beats, and its last frame fills James's black. A new client `FlagshipStage` follows it inside `#selected-work`:
- one sticky stage with four stacked scenes;
- one rAF loop mapping scroll progress to scene segments and transitions;
- a chapter index and a refraction line;
- a native `<dialog>` holding the interactive preview and the breakdown;
- an unpinned archive.

The same DOM serves the WebGL, no-WebGL and reduced-motion modes. Only the opener differs: in static mode it is a still composition.

**Tech Stack:** Next 16.3, React 19.2, TypeScript, Tailwind v4 (plus one component CSS file), Playwright, sharp.

**Spec:** `docs/superpowers/specs/2026-12-27-selected-work-v2-design.md` (read the "Owner decisions" and "Structure call" sections first; they override the earlier sections).

## Global Constraints

- Branch `selected-work-v2` only. Never push to `main`, never deploy.
- No new runtime dependencies. No iframes or embeds of live sites.
- Technologies shown, exactly:
  - james-robbins: Next.js, React, TypeScript, Tailwind CSS, GSAP, Lenis.
  - prodwb: Next.js, React, TypeScript, Tailwind CSS, GSAP, Framer Motion, Lenis, OGL.
  - crav: Next.js.
  - mccann-window: Next.js.
- Real captured screenshots only. The McCann capture runs with GET-only network routing and never presses the final submit.
- Purple is the optical accent: the refraction line and the active index state. Bronze stays on site UI only: the archive rules and labels.
- No custom cursor. Animate transform, opacity and clip-path only, with cached style writes. No canvas in the flagship stage.
- Hero, loader, navigation, GitHub section and later sections are untouched.
- CRLF files stay CRLF (`globals.css`, `site.ts`, `tests/portfolio.spec.ts`, `PageLoader.tsx`). Edit them with Python using `newline=''`.

## Review Focus

1. **Anchor jumps** (chapter index, `#work/<slug>` deep link, skip link) land on the intended scene on desktop and mobile. Pins test: "chapter index jumps to each flagship scene".
2. **Dialog close** restores focus and does not move the scroll, and Back on the hash closes it. Pins test: "project dialog opens from button and hash, traps and restores focus".
3. **Mobile at 390 and at 320** has no horizontal overflow, and no scene's text is cut. Pins test: "mobile flagship scenes fit without overflow".
4. **Reduced motion** has no pinned stage, and every scene is visible as a still. Pins test: "reduced motion lays the flagships out as stills".
5. **WebGL context failure** mid-chapter falls back to static, and the flagships keep working. Pins test: "no-WebGL keeps the full flagship experience".

---

### Task 1: Capture the real media

**Files:**
- Create: `scripts/capture-flagships.mjs`
- Output: `public/media/{james-robbins,crav,prodwb,mccann-window}/*.webp`

- [ ] **Step 1:** Write the script (Playwright + sharp).
  - Route every non-GET request to abort.
  - Desktop runs at 1440×900 and DPR 2, saved as WebP at 1600w and q78.
  - Mobile runs at 390×844, DPR 2 and isMobile, saved at 780w and q80.
  - Tall previews are full-page captures, capped at 5 screens, saved at 1000w (desktop) or 520w (mobile) and q72.
- [ ] **Step 2:** Shots to capture:

  | Project | Desktop | Mobile | Tall preview |
  |---|---|---|---|
  | **james-robbins** | `landing`, `film-tv`, `fine-art`, `production` (#concept-design), `about` | `mobile-landing`, `mobile-fine-art` | desktop |
  | **crav** | `home`, `home-story` (one screen down), `menu`, `spices` | `mobile-home`, `mobile-menu` | mobile |
  | **prodwb** | `hero` (wait 15s), `works` (#works), `vault` (#vault), `licensing` (#licensing) | `mobile-hero` | desktop |
  | **mccann-window** | `desktop-home` | `mobile-home`, `step-1`, `step-2`, `step-3` | (none) |

  - **crav:** the existing `crav-ordering.webp` stays as the order step.
  - **prodwb dither:** a Bayer-ordered dither of `hero`, `works` and `vault` in two tones (`#08070c` and `#f4f1ea`), as `*-dither.webp`.
  - **mccann-window, steps:**
    - **step-1:** the selected issues, rooms and window count.
    - **step-2:** the style and material selected; no file uploaded.
    - **step-3:** the contact form, left empty. Do not press its submit.
- [ ] **Step 3:** Run `node scripts/capture-flagships.mjs`. Expected: every file is written, and the log shows `blocked: []`, or only blocked non-GET requests.
- [ ] **Step 4:** Look at every image. Re-capture any that is blank, mid-animation or shows a cookie or banner overlay.

### Task 2: Flagship data

**Files:**
- Modify: `src/data/types.ts`
- Create: `src/data/flagships.ts`

**Interfaces (Produces):**
```ts
export type Shot = ProjectMedia & { device: "desktop" | "mobile" };
export type FlagshipPreview =
  | { kind: "scroll"; device: "desktop" | "mobile"; tall: ProjectMedia }
  | { kind: "steps"; device: "mobile"; steps: readonly (ProjectMedia & { hotspot: { x: number; y: number; w: number; h: number } })[] };
export type Flagship = {
  slug: "james-robbins" | "crav" | "prodwb" | "mccann-window";
  scene: "exhibition" | "order-rail" | "session" | "window";
  technologies: readonly string[];
  shots: readonly Shot[];            // in scene order
  preview: FlagshipPreview;
  tone: "dark" | "light";
};
export const flagships: readonly Flagship[];               // order: james, crav, prodwb, mccann
export const archiveSlugs: readonly ProjectSlug[];          // vortex, zens-den, liberty-landscapes, irish-house
```

- [ ] **Step 1:** Add the types and the data. Alt text describes only what each capture shows. The McCann hotspots are measured on the captured step images, as fractions of their width and height.
- [ ] **Step 2:** `npx tsc --noEmit -p .` passes.

### Task 3: Engine without the carousel and showcase

**Files:**
- Modify: `src/components/ui/prism-timeline.ts`
- Modify: `src/components/ui/prism-hero-scroll-showcase.tsx`
- Modify: `src/components/work/WorkChapter.tsx`

**Interfaces:**
- `buildTimeline(projectCount, featureCount, lineCount, beats)`:
  - With `projectCount === 0`, the carousel ranges are spent before the start (alpha 0 throughout), and `gizmoOut` lands at `[O*0.85, O*1.1]`.
  - With `featureCount === 0`, `total` ends at `W0 + 250k`.
  - A new range `exit: [W0 + 200k, W0 + 236k]`.
- `getPrismTrackLength(projectCount, featureCount, beats?)` returns `round(total * 1500 / 1188.6)`, the old density.
- The engine gains a prop `exitColor?: string`. After `T.exit` starts, the backdrop bg lerps to it, and `lit` and `grid` go to 0.
- With no projects, the carousel JSX (the meta, nav and live region) is not rendered and the carousel textures are not built.

- [ ] **Step 1:** Implement the above. In `WorkChapter`, pass `projects={[]} featured={[]} exitColor="#0f0c09"` and `beats={{ statement: 240 }}`.
- [ ] **Step 2:** Build, then screenshot the chapter at its end. Expected: the frame is uniform `#0f0c09` (within 2 RGB). There is no carousel UI at any p, and the opener and Approach sheet are unchanged.

### Task 4: FlagshipStage shell

**Files:**
- Create: `src/components/work/flagships/FlagshipStage.tsx`
- Create: `src/components/work/flagships/stage-loop.ts`
- Create: `src/components/work/flagships/flagships.css`
- Create: `src/components/work/flagships/ChapterIndex.tsx`
- Create: `src/components/work/flagships/RefractionLine.tsx`
- Modify: `src/components/work/WorkChapter.tsx` (render `<FlagshipStage>` after the track in both modes)

**Interfaces (Produces):**
```ts
// stage-loop.ts
export type SceneRender = (local: number, ctx: { narrow: boolean; reduce: boolean }) => void;
export const SEGMENTS: readonly { id: string; len: number; kind: "scene" | "transition" }[];   // spec table
export function segmentAt(p: number): { index: number; local: number };
// FlagshipStage registers one SceneRender per scene and one per transition.
```

- **Wrapper:**
  - `section.flagships[data-motion="full"|"reduce"]` with `--len` (sum of segments in vh, ×0.85 when narrow).
  - It holds a `.flagships__stage` that is sticky at 100svh, plus absolute anchors `#work-<slug>` at each scene's start offset.
- **Loop:** the same smoothing as ActivityStage (exponential at 7). It runs only while the wrapper is within 25% of the viewport.
- **Scenes:**
  - Each scene gets `data-active`. Inactive scenes are `visibility:hidden` and `inert`.
  - The header tone is written each frame from the active scene's `tone`. It is compared against `document.documentElement.dataset.headerTone`, so it self-heals against the engine.
- **ChapterIndex:**
  - Fixed to the bottom on desktop; a `NN / 04` counter on mobile.
  - Each item dispatches `portfolio:scroll-to` to its anchor.
  - The active item is underlined in purple (`--prism`, defined once in globals).
- **RefractionLine:** one element with a spectrum gradient. Transitions set its `transform` (translateX sweep) and its `--to` colour.

- [ ] **Step 1:** Write the Playwright test "chapter index jumps to each flagship scene". For each of the four, click the index item and expect that scene's `[data-active="true"]` within 2s, plus a correct header tone.
- [ ] **Step 2:** Run it. Expected: it fails (no index).
- [ ] **Step 3:** Implement the shell, with each scene as a placeholder showing its title.
- [ ] **Step 4:** The test passes on desktop-chromium and mobile-chromium.

### Task 5: Scene: James, "The Exhibition"

**Files:** create `src/components/work/flagships/scenes/Exhibition.tsx` and add its rules to `flagships.css`.

- **Layout:**
  - Dark wall `#0f0c09`, with the spaced serif title in the system serif stack.
  - Three framed shots (landing, film-tv, fine-art; production replaces fine-art when narrow), each with a wall label `<figcaption>`.
  - Category and role sit below.
  - Actions: **Explore project** and **View live site ↗**.
- **render(local):**
  - The gallery light (a promoted radial-gradient layer) moves across frames 0→1→2.
  - The lit frame gets `translateZ`-free scale 1.02, and its label opacity goes to 1.
  - The wall parallax is 0.4×.
  - Narrow: the frames stack, and the light moves vertically.
- **Reduce:** all frames lit, nothing moves.
- [ ] Implement, then screenshot at local 0, 0.5 and 1 on desktop and mobile. Check the text isn't clipped and there's no overflow.

### Task 6: Scene: CRAV, "The Order Rail"

**Files:** `scenes/OrderRail.tsx` and its CSS.

- **Layout:**
  - Cream `#f3dfc8`, with a giant `CRAV` in signal red as an aria-hidden background word.
  - Rail steps: `01 Discover` (home), `02 Taste` (home-story), `03 Choose` (menu), `04 Order` (the existing ordering shot), `05 Spice` (spices), `06 On mobile` (mobile-home).
- **render(local):**
  - The rail's `translateX` runs from 0 to -(railWidth - viewport), with the giant word at -0.35× the other way.
  - The active step's number fills mustard `#ffc719`.
  - Narrow: no rail travel. The steps flow vertically beside a sticky phone showing `mobile-menu`. The local value only highlights the current step.
- **Keyboard:** a focused step dispatches `portfolio:scroll-to` to its offset.
- **Reduce:** the steps become a 3×2 grid.
- [ ] Implement, then screenshot at local 0, 0.5 and 1 on desktop and mobile.

### Task 7: Scene: PRODWB, "The Session"

**Files:** `scenes/Session.tsx` and its CSS.

- **Layout:** black `#08070c` and bone. Arrangement lanes (decorative bars, CSS only) sit over a large `hero` shot, with the `hero-dither` image stacked exactly over it.
- **render(local):**
  - The red playhead's `translateX` runs 0→100%.
  - The dither layer's `clip-path: inset(0 0 0 X%)` follows it, so the clear image is revealed behind the playhead.
  - Narrow: the playhead is vertical, with `inset(Y% 0 0 0)`.
- **Lens:**
  - Pointer move or touch-hold on the image sets `--lx` and `--ly` on the dither layer.
  - A mask `radial-gradient(circle 90px at var(--lx) var(--ly), transparent 98%, #000)` clears a window.
  - It updates on rAF only, with no cursor element.
- **Reduce:** fully clear, with the playhead hidden.
- [ ] Implement, then screenshot at local 0, 0.5 and 1 on desktop and mobile, and check the lens with a pointer.

### Task 8: Scene: McCann, "Through the Window"

**Files:** `scenes/ThroughWindow.tsx` and its CSS.

- **Layout:**
  - Warm white `#f7f4ee`.
  - A four-pane window frame: deep teal `#17343d` mullions drawn as two CSS cross bars.
  - A phone at the centre showing `mobile-home`, `step-1`, `step-2` and `step-3`.
  - A step list beside it: `Start`, `Your home`, `Preferences & photo`, `Contact details`. The labels are the planner's own words, with an amber `#d66a2c` marker.
- **render(local):**
  - The phone image cross-fades between the 4 screens: 4 stacked `<img>` with opacity.
  - The step marker moves.
  - Narrow: the phone fills the width, and the step list becomes a compact stepper above it.
- **Reduce:** a strip of four phones.
- [ ] Implement, then screenshot at local 0, 0.33, 0.66 and 1 on desktop and mobile.

### Task 9: Transitions

**Files:** `FlagshipStage.tsx` (transition renders), `flagships.css`.

- **James → CRAV:**
  - The refraction line sweeps left to right, with `--to` going from oxblood to `#ee2217`.
  - The cream layer follows it via `clip-path: inset(0 X% 0 0)`.
  - The `CRAV` word enters from the right edge as `translateX(100%→0)`.
- **CRAV → PRODWB:**
  - A hard cut at local 0.5: the black layer opacity goes 0→1 within 0.04 of local.
  - The red playhead line crosses the full width over the whole segment.
- **PRODWB → McCann:**
  - Four pane layers (the PRODWB scene clipped into quadrants) translate outward from the mullion centre.
  - The McCann scene sits beneath. The refraction line runs vertically down the centre with `--to` set to `#d66a2c`.
- **Into James:** none needed, since the engine exits on the same black.
- **Out of McCann:** the stage unpins and the archive follows in normal flow.
- [ ] Implement, then capture video frames across each transition on desktop. Check each frame is clean and holds 60fps (`actfps`-style probe: no frame over 33ms after warm-up).

### Task 10: Project dialog with the interactive preview

**Files:**
- Create: `src/components/work/flagships/ProjectDialog.tsx`
- Create: `src/components/work/flagships/previews/ScrollPreview.tsx`
- Create: `src/components/work/flagships/previews/StepPreview.tsx`

**Interfaces:**
- `ProjectDialog({ slug: string | null, onClose })` is opened by `FlagshipStage` state.
- The hash `#work/<slug>` opens it on load and on `hashchange`. Closing removes the hash with `history.replaceState`, keeping the scroll.

**The dialog:**
- **Theme:** a native `<dialog>` opened with `showModal()`, using the project's palette.
- **Structure:**
  - The preview comes first.
  - Then the breakdown:
    - **Overview** (`longDescription`).
    - **What it does** (capabilities).
    - **Built with** (`technologies`).
    - **Gallery:** every shot. Arrow keys move through it.
  - Then the actions: View live site ↗ and Start something similar (WhatsApp, when present).
- **Behaviour:**
  - Esc, the close button and a backdrop click all close it.
  - Focus returns to the opener.
  - The page scroll is locked while it is open (`portfolio:scroll-lock` if present; otherwise `overflow:hidden` on html, restoring scroll exactly).

**The previews:**
- **ScrollPreview:** a device frame (laptop or phone, drawn in CSS) around an `overflow-y:auto` viewport holding the tall `<img>`. It is focusable and keyboard scrollable, with a "Scroll the real page" hint that fades after the first scroll.
- **StepPreview:** a phone holding the current step image. A transparent button over the hotspot reads "Next step: <label>", and there are Back and Restart controls.

- [ ] **Step 1:** Write the test "project dialog opens from button and hash, traps and restores focus".
  - Click **Explore project** in the active scene. The dialog is visible, and its live link equals the project's `liveUrl`.
  - Press Esc. The dialog closes, focus is on the opener, and scrollY is unchanged (±2px).
  - Navigate to `/#work/crav`. The dialog shows CRAV.
  - Check that no `iframe` exists anywhere on the page.
- [ ] **Step 2:** The test fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** The test passes on desktop-chromium, mobile-chromium and desktop-webkit.

### Task 11: Archive

**Files:** create `src/components/work/flagships/Archive.tsx` and add its CSS.

- **Layout:** paper background, with a heading row `Archive` and `04 projects`.
- **Rows:** `[data-archive-item=slug]` showing name, category and either the live link or the "Concept artwork¹" note for zens-den.
- **Behaviour:**
  - The scroll draws each row's bronze rule (scaleX by row progress).
  - On desktop, hovering or focusing a row shows its cover in a fixed preview slot.
  - On mobile, each row shows an inline thumbnail.
- **Reduce:** the rules are fully drawn.
- [ ] Test "archive lists exactly the four other projects": the slugs in order, zens-den has no live link, and the others have exact `liveUrl`s.

### Task 12: Static opener for no-WebGL and reduced motion

**Files:** `WorkChapter.tsx` and `globals.css` (via Python, CRLF).

- **Static mode** replaces the text list with:
  1. **Opener:** `Work` in the chapter's display size over `/media/hero/glass-a.webp`, with a CSS light beam.
  2. **Approach sheet:** a still copy of the dark sheet, using the same markup classes, rendered without the engine, so it carries the statement lines and note.
  3. **`<FlagshipStage>`.**
- The old `work-chapter__list` and its CSS are removed.

- [ ] **Step 1:** Update the tests that expect `[data-work-item]` × 8 (lines near 67, 192, 328 and 588 in the spec). The new expectation:
  - The four `[data-flagship]` scenes are in order.
  - `[data-archive-item]` × 4.
  - In static and reduced modes, there is no `ol` list of projects and the opener image is visible.
- [ ] **Step 2:** Implement. The tests "no-WebGL keeps the full flagship experience" and "reduced motion lays the flagships out as stills" pass:
  - **No-WebGL** (`?webgl-off`): the stage is sticky and scenes change with scroll.
  - **Reduced motion:** the stage is not sticky, all four scenes are visible in flow, and the archive rules are fully drawn.

### Task 13: Mobile art direction and fit

- [ ] **Test** "mobile flagship scenes fit without overflow": at 390×844 and 320×640, for each scene at local 0.5:
  - `document.documentElement.scrollWidth <= innerWidth`;
  - every `[data-flagship-copy]` bounding box lies within the viewport.
- [ ] **Fix** whatever fails. Review screenshots at 390 for each scene and transition.

### Task 14: Remove the old WebGL test expectations and run the full suite

- [ ] **Step 1:** Rewrite the test "WebGL work chapter pins a carousel of every project when supported" (around line 245) as "WebGL work chapter hands the portal to the flagship stage":
  - The engine canvas exists.
  - At the track end, the flagship stage is pinned and James is active.
- [ ] **Step 2:** `npx tsc --noEmit -p .`, `npm run lint`, `npm run build`, then `npx playwright test`. Expected: all pass (the existing project-specific skips stay).
- [ ] **Step 3:** Frame probe across the whole chapter on desktop and mobile. Expected: at most 3 frames over 33ms after warm-up.
- [ ] **Step 4:** Start the local preview (`npx next start -p 3200`) and leave it running for the owner. Report the URL and the three ways to view it (normal, `?webgl-off`, OS reduced motion).
- [ ] **Step 5:** Commit on `selected-work-v2` in logical commits, each with the Co-Authored-By line. Do not push.
