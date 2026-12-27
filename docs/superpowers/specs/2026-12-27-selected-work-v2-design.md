# Phase 1: Selected Work v2 (design)

Status: draft for approval. Branch `selected-work-v2`. Nothing is pushed to `main` and nothing is deployed without the owner's explicit authorization.

## Why

The work chapter is the portfolio's strongest proof of craft, but at the moment it shows eight projects as the same card in a carousel. The flagship work should read the way a studio presents a case: each project in its own visual world, with real screenshots, something to try, and an honest breakdown. The chapter should then hand cleanly to the GitHub section.

## Goals

- Keep the 3D prism opener (the WORK word, the glass A and the scroll gizmo) and the dark Approach sheet exactly as they work today.
- Give four flagship projects (James CD Robbins, CRAV Burgers, PRODWB, McCann Window & Exteriors) each its own composition, drawn from that project's brand rather than from one shared template.
- Make the transitions between projects deliberate moments that link one world to the next. A repeated scroll fade does not count.
- Use only real material: screenshots captured from the live sites, live embedded previews, and technologies confirmed by the owner.
- List the other four projects in a compact archive.
- Make the experience equally polished without WebGL, with reduced motion and on mobile. It must never degrade into a plain text list.

## Non-goals

- New copy claiming results, metrics, clients or technologies that cannot be verified.
- A custom cursor (it stays removed).
- Changes to the hero, the loader, the GitHub section or the sections below it (those are later phases).

## Anti-goals (failure even if it "works")

- All four chapters feel like the same layout with different colours.
- Scroll-jacked pacing that feels slow, or any chapter that stutters on a mid-range phone.
- Visitors can't find the live links or the breakdowns without hunting.
- Anything on the page presents an unconfirmed technology or invented detail as fact.

## Constraints

- Next 16.3, React 19.2, Tailwind v4, GSAP and Lenis, with three.js only in the existing engine. No new runtime dependencies.
- Identity: off-white paper, ink black and Helvetica stay. **Purple is the signature optical accent**: the prism's light, the refraction line and active states. Bronze is kept for the site's own UI details (labels, rules, archive hover).
- The memory rules stay in force: smoothness first, everything scroll-reactive, a reduced-motion fallback, and real projects only.
- About the same total scroll length as today (the chapter is 1500vh now).

## Approaches considered

- **A. Keep the 3D chapter and replace its carousel and showcase with four editorial chapters plus an archive (chosen by the owner).** This keeps the signature piece, and each project appears once.
- B. Replace the whole 3D chapter. This was rejected because it would lose the most technically impressive work.
- C. Keep the chapter and add a showcase below it. This was rejected because every project would appear twice.

Within A, the flagship chapters are built in **DOM, not WebGL**. Real text, links and images keep them accessible and indexable, and their cost stays predictable. Most importantly, one implementation serves the WebGL, no-WebGL and reduced-motion modes alike, so the fallback is the same experience rather than a lesser copy. WebGL keeps the parts where it earns its cost: the opener, the Approach sheet and the portal.

## The chapter, start to finish

```
#selected-work (one pinned scroll track, about 1500vh)
 1  Opener          WORK + rotating glass A                 WebGL, unchanged
 2  Approach        dark sheet, refracted statement         unchanged
 3  Portal          fly-through, resolves to James's black  WebGL, existing beat, new exit colour
 4  James Robbins   "The Exhibition"                        DOM, about 220vh
 5  CRAV Burgers    "The Order Rail"                        DOM, about 240vh (horizontal travel)
 6  PRODWB          "The Session"                           DOM, about 200vh
 7  McCann          "Through the Window"                    DOM, about 220vh
 8  Archive         the other four projects                 DOM, natural height, not pinned
 → GitHub activity
```

The carousel beat and the curved-screen showcase beat are removed from the engine. Their scroll length moves to chapters 4–7.

A slim **chapter index** (`01 JAMES · 02 CRAV · 03 PRODWB · 04 McCANN · ARCHIVE`) shows from chapter 4 to the archive:
- It runs along the bottom edge on desktop and is a compact counter (`02 / 04`) on mobile.
- The current item is underlined in purple, and each item jumps to its chapter.
- It doubles as the progress bar.

## The refraction line

One element links every transition: a thin spectral line, the light leaving the prism. At each handover it sweeps across the screen. As it passes, its spectrum narrows to the next project's accent colour, and that colour floods in behind it.

This keeps purple and the prism present across four very different brands without painting purple over them. It is a single absolutely positioned element animated by transform and opacity, and costs one composited layer.

## Flagship chapters

Every chapter has the same three affordances in the same place, so they are always easy to find, however different the composition:
- **View live site ↗**
- **Breakdown** (opens the project dialog)
- **Try it** (a live embed, loaded only on click)

### 4. James CD Robbins: "The Exhibition"

Brand: near-black `#0f0c09`, cream `#e6d6c2`, oxblood `#a8322a`, a spaced serif name and gallery restraint.

```
 ┌──────────────────────────────────────────────────────────────┐
 │  J A M E S   C D   R O B B I N S            01 / 04          │
 │                                                              │
 │   ┌───────────┐        ┌──────────────────┐      ┌──────┐    │
 │   │ landing   │  ←lit→ │ film & tv gallery│      │mobile│    │
 │   │  page     │        │                  │      │      │    │
 │   └───────────┘        └──────────────────┘      └──────┘    │
 │   Wall label           Wall label                            │
 │   Landing — 1440px     Set gallery — notes                   │
 │                                                              │
 │  Artist & Production Designer Portfolio · Design & Dev       │
 │  View live site ↗    Breakdown    Try it                     │
 └──────────────────────────────────────────────────────────────┘
```

- **Composition:** a dark gallery wall. The screenshots hang as framed works at different sizes, each with a museum-style wall label (what the view is and the viewport it was captured at). The title uses widely spaced serif caps, echoing the client's site. It uses the system serif stack, so no font download.
- **Scroll:** a soft gallery light (a radial gradient layer, transform only) travels from frame to frame. The lit frame comes forward slightly and its label fades in. The wall drifts at a slower parallax than the frames.
- **Interaction:** hovering or focusing a frame lifts it and shows its label. Clicking opens the breakdown at that image.
- **Mobile:** the frames stack in one column, the light moves vertically, and the labels sit under the frames.
- **Exit:** the oxblood accent is the last colour the refraction line carries out.

### 5. CRAV Burgers: "The Order Rail"

Brand: cream `#f3dfc8`, signal red `#ee2217`, mustard `#ffc719`, oversized type and loud food commerce. This is the first light chapter, a deliberate break after the dark exhibition.

```
 ┌──────────────────────────────────────────────────────────────┐
 │ CRAV ███████████████████████████ (giant red word, drifting)  │
 │                                                              │
 │  01 DISCOVER ──── 02 CHOOSE ──── 03 ORDER ──── 04 ON MOBILE  │
 │  ┌─────────┐      ┌─────────┐    ┌─────────┐   ┌───┐         │
 │  │ hero    │      │ menu    │    │ cart    │   │ ▯ │         │
 │  └─────────┘      └─────────┘    └─────────┘   └───┘         │
 │         ← the rail travels sideways as you scroll down →     │
 │  E-commerce / Restaurant   View live site ↗  Breakdown  Try it│
 └──────────────────────────────────────────────────────────────┘
```

- **Composition:** the commerce journey laid out as an order ticket. Numbered steps run along a horizontal rail, each a real screenshot: hero, brand, menu, ordering, ingredients, mobile.
- **Scroll:** vertical scroll moves the rail sideways (pinned horizontal travel). A giant red **CRAV** behind it slides the other way. The active step's number fills mustard.
- **Interaction:** steps are focusable and clicking one opens the breakdown at that screen. **Try it** embeds the live shop.
- **Mobile:** no sideways travel. The steps stack vertically beside a sticky phone that shows the mobile screenshot, and the giant word becomes a header band.
- **Entry transition:** the refraction line crosses the black wall. Behind it the wall turns cream, as if a gallery light were switched to daylight, and the red word slams in from the edge.

### 6. PRODWB: "The Session"

Brand: near-black `#08070c`, bone `#f4f1ea`, red `#cf3543`, dark editorial direction, and the DitherVeil avatar interaction.

```
 ┌──────────────────────────────────────────────────────────────┐
 │ PRODWB                                    ● REC   03 / 04     │
 │ ▁▂▅▇█▇▅▃▂▁▂▃▅▇▅▃▁   (arrangement lanes, playhead →)          │
 │ ┌──────────────────────────────────────────────────────────┐ │
 │ │░░▒▒▓▓ dithered screenshot ▓▓▒▒░░ │ clear where the        │ │
 │ │░░▒▒▓▓                   playhead │ playhead has passed    │ │
 │ └──────────────────────────────────────────────────────────┘ │
 │ Music Producer / Beatmaker Portfolio  View live ↗ Breakdown Try it│
 └──────────────────────────────────────────────────────────────┘
```

- **Composition:** a session view, with arrangement lanes over a large screenshot.
- **Scroll:** the screenshot starts as a **dither**, a nod to the site's own DitherVeil. A red playhead scrubs across it with the scroll and leaves the clear image behind.
- **How it's built:** the dithered version is generated **at build time** with sharp, already a dependency, as a second image. The reveal is a CSS mask moved by transform, so there is no runtime canvas.
- **Interaction:** hovering or touching the image opens a small clear window under the pointer (a CSS mask that follows the pointer, with no custom cursor). **Try it** embeds the live site.
- **Mobile:** a vertical playhead scrubs top to bottom, and touch-and-hold reveals the clear image.
- **Entry transition:** a hard cut, like a beat drop. The cream page drops to black on one scroll beat, and the red playhead is the only thing that moves through the cut.

### 7. McCann Window & Exteriors: "Through the Window"

Brand: warm white `#f7f4ee`, deep teal `#17343d`, amber `#d66a2c`. The product is a mobile-first, step-by-step consultation.

```
 ┌──────────────────────────────────────────────────────────────┐
 │  ┌──────────────┬──────────────┐     1  Rooms                │
 │  │              │              │     2  Window problems  ◀   │
 │  │    ┌────┐    │              │     3  Options              │
 │  │    │ ▯  │ phone, step 2     │     4  Photo upload         │
 │  │    └────┘    │              │     5  Project details      │
 │  ├──────────────┼──────────────┤                             │
 │  │   (window mullions frame the scene)                        │
 │  └──────────────┴──────────────┘                             │
 │  Windows / Home Improvement  View live ↗  Breakdown  Try it   │
 └──────────────────────────────────────────────────────────────┘
```

- **Composition:** a large four-pane window frame. Its panes hold the scene, and a phone sits at its centre.
- **Scroll:** the phone steps through the real consultation flow (rooms, window problems, options, photo upload, project details), with one captured mobile screen per step. The step list beside it ticks along in teal with an amber marker.
- **Interaction:** this is the flagship for **Try it**. Clicking loads the live consultation inside the phone, so visitors can tap through the actual flow on the page.
- **Mobile:** the phone fills the width, and the step list becomes a compact stepper above it.
- **Entry transition:** the dark session opens like window panes. The four panes slide apart along the mullions to reveal McCann's light scene, and the refraction line runs down the centre mullion.

### 8. Archive

The other four (VORTEX, Zen's Den, Liberty Landscapes, The House) sit on paper, back in the site's own identity, as a typographic index:

```
 ARCHIVE                                              04 projects
 ─────────────────────────────────────────────────────────────
 VORTEX              Gym / Fitness              View site ↗   [preview]
 ZEN'S DEN           Restaurant / Interactive   Concept art¹
 LIBERTY LANDSCAPES  Landscaping / Lead Gen     View site ↗
 THE HOUSE           Hospitality / Irish pub    View site ↗
 ─────────────────────────────────────────────────────────────
 ¹ Zen's Den has no live site; its images are original artwork made for this portfolio.
```

- **Behaviour:**
  - Rows draw in with the scroll (each row's rule draws left to right).
  - On desktop, hovering or focusing a row shows its screenshot in a fixed preview slot on the right. Nothing follows the pointer.
  - On mobile, each row shows a thumbnail inline.
  - The bronze hover rule is used here.
- **Zen's Den:** clearly labelled as concept artwork with no live link, as its data says.

## Breakdown dialog

The breakdown is a native `<dialog>` themed in the project's palette, so the pinned scroll position is never disturbed. It contains:

- **Header:** project name, category and role ("Design & Development").
- **Overview:** the existing `longDescription`.
- **What it does:** the existing capability list, which is already grounded in the live sites.
- **Built with:** only technologies the owner has confirmed (see Open items). If none are confirmed, the row is hidden.
- **Gallery:** every desktop and mobile screenshot, with a large viewer and keyboard arrows.
- **Actions:** View live site ↗, Try it, and Start something similar (WhatsApp).

Esc, the close button and the backdrop all close it. Focus returns to the button that opened it. Each dialog has a URL hash (`#work/crav`), so a breakdown can be shared as a link.

## Try it (live previews)

All four live sites allow embedding (checked 2026-12-27: no X-Frame-Options or CSP frame rules). The rules for embeds:
- An embed loads **only on click**, one at a time, inside a device frame (laptop or phone, per project).
- It is unloaded when closed.
- If the site fails to load within 8 seconds, it falls back to the screenshot with a "Open in new tab ↗".

## Fallback, reduced motion and mobile

| Mode | Opener / Approach / Portal | Flagship chapters and archive |
|---|---|---|
| WebGL, full motion | as today | pinned, scroll-driven, as designed above |
| No WebGL (or Save-Data) | **static opener:** the WORK word over the rendered glass-A image with its light beam, then the Approach sheet as a still composition | identical DOM chapters, fully scroll-driven |
| Reduced motion | static opener and sheet | not pinned. Each chapter is laid out as a still composition (gallery wall, rail as a grid, PRODWB fully clear, McCann steps as a strip of phones). Transitions are colour cuts. |
| Mobile | as today (the engine already adapts) | the mobile compositions described per chapter, with pinned lengths ×0.8 |

None of these modes produces a plain list.

## Media plan

- **Capture fresh screenshots from the live sites** with the existing capture script (Playwright and sharp), at 1440×900 desktop and 390×844 mobile, as WebP:
  - **James:** landing page, fine-art collection, film & TV gallery, production design page, mobile landing.
  - **CRAV:** the existing six are reused.
  - **PRODWB:** hero, selected work, mobile.
  - **McCann:** each consultation step on mobile, plus desktop.
- **PRODWB dither:** the dithered versions are generated by the same script.
- **Delivery:** every image goes through `next/image` with explicit sizes. Only the first chapter's images load eagerly once the chapter is near; the rest load lazily.

## Performance budget

- One rAF scroll loop for all chapters, using the existing pattern: cached style writes, and only transform, opacity and clip-path animated.
- No canvas or WebGL in chapters 4–8.
- Gradients sit on their own promoted layers (lessons from the Approach sheet).
- Targets: no frame over 33ms in the slow-frame probe (desktop 1440, mobile 390). No layout shift. No horizontal overflow at 320–1920px.
- The WebGL engine gets lighter, because the carousel and showcase textures and meshes go.

## Tests (Playwright)

- **Order:** the chapter order and the four flagship chapters render with their real screenshots. The archive lists exactly the four other projects, and Zen's Den shows no live link.
- **Breakdown:** opens with the button or the hash, traps focus, Esc closes it, focus returns, and its live link is exact.
- **Try it:** nothing is embedded until clicked; one click adds exactly one embed.
- **Fallbacks:** `?webgl-off`, reduced motion and mobile 390 all render every chapter's composition, with no plain list (asserted by layout, not just text).
- **Navigation:** the chapter index jumps to each chapter; the skip link reaches GitHub activity.
- The existing tests for the opener, the Approach sheet and the WebGL paths keep passing.

## Open items: the owner decides

1. **Technologies.** Nothing is shown until you confirm it. Found so far:
   - **James CD Robbins**, local repo `james-robbins-portfolio`, package list: Next.js, React, three.js, React Three Fiber, Drei, GSAP, Lenis, Tailwind CSS, Zustand. Confirm which of these are actually used on the live site.
   - **PRODWB**, local repo `music-portfolio`, package list: Next.js, React, Supabase, Whop (payments), GSAP, Framer Motion, Lenis, OGL, Tailwind CSS. Same question.
   - **CRAV Burgers:** the live site shows Next.js. The rest is unknown, since there is no local repo.
   - **McCann:** the live site shows Next.js. The rest is unknown, since there is no local repo.
2. **Screenshot capture:** OK to capture new screenshots from the four live sites? This includes walking McCann's consultation flow with dummy answers, without submitting it.
3. **Try it embeds:** OK to embed the live sites, PRODWB included, with its payment flow inside the frame?

## Owner decisions (2026-12-27) — these override anything above

- **Technologies (verified from source imports, not package.json):**
  - **James CD Robbins:** Next.js, React, TypeScript, Tailwind CSS, GSAP, Lenis. three.js, React Three Fiber, Drei and Zustand are listed in its packages but never imported, so they are not claimed.
  - **PRODWB:** Next.js, React, TypeScript, Tailwind CSS, GSAP, Framer Motion, Lenis, OGL (OGL drives the DitherVeil). Its Supabase and Whop commerce code is not claimed as operational.
  - **CRAV and McCann:** Next.js only, until more is confirmed.
- **Screenshots:** approved, desktop and mobile, from all four live sites. On McCann, the dummy walk-through uses GET-only network access, so nothing can be submitted, ordered, paid for or changed.
- **No live embeds.** "Try it" becomes **Preview**: an interactive preview made from real captured assets.
  - **James and PRODWB:** a device frame you can scroll through, holding a tall capture of the real page.
  - **CRAV:** a phone frame holding the real mobile page, which you can scroll.
  - **McCann:** a tap-through of the real planner steps. Tapping the captured primary button advances to the next captured screen.
  - Every preview has **Open live site ↗**, which opens in a new tab.
- **Pacing:** the 1500vh track is cut down rather than preserved.
  - The engine part (opener, Approach and portal) is about 530vh.
  - The four flagships share **one pinned stage of about 640vh** (×0.85 on mobile), and the archive is not pinned.
  - The whole chapter comes to about 1170vh plus the archive, and the chapter index gives one-tap jumps.

## Structure call: one stage for the four flagships

The four flagship scenes live in **one sticky stage**, stacked. A single scroll progress across the flagships wrapper drives each scene's segment and the designed transitions between them (colour floods, the beat-drop cut, the window panes). This is the only way to make transitions choreographed rather than one section sliding over another.

- **Hidden scenes:** they are `visibility:hidden` and `inert`.
- **Jumps:** each scene has an anchor at its scroll offset (`#work-<slug>`), which the chapter index jumps to.
- **Reduced motion:** the stage is unpinned. The scenes flow one after another as still compositions.
- **Approximate segments (vh):**

| Segment | Length |
|---|---|
| James | 120 |
| → CRAV | 35 |
| CRAV | 160 |
| → PRODWB | 25 |
| PRODWB | 110 |
| → McCann | 35 |
| McCann | 140 |
| Exit | 15 |

- **One dialog per project:** the interactive preview sits at the top and the breakdown below. Each chapter therefore has two actions: **Explore project** (the dialog) and **View live site ↗**.

## Calls made in the design (check these)

- **Handover from 3D to DOM:** the engine's track now ends after the portal. Its last frame is a full-screen fill of James's `#0f0c09`. Chapter 4 is the next sibling section, starting on that same colour, so the seam is invisible and the WebGL canvas pauses once it is off screen.
- **Header colour:** each chapter sets the existing header tone (`data-tone`): invert over James and PRODWB, normal over CRAV, McCann and the archive.
- **Keyboard on the CRAV rail:** focusing a step scrolls the page to that step's position, so the sideways travel never hides focus.
- **Flagship order:** James, CRAV, PRODWB, McCann. This alternates dark, light, dark, light, and every transition is a real change of world.

## Left to the builder

- Exact easing curves, chapter lengths within ±20%, and copy for the small wall labels (describing only what each screenshot shows).
- How the shared scroll loop is split into modules, as long as it stays one loop.
