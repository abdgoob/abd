# Work Chapter Approach Sheet (Prism, dark) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the work chapter's statement sheet as a dark Prism room (glass A, beam, spectrum, gradient type with a spectral reveal edge) without changing its motion.

**Architecture:** DOM/CSS inside `prism-hero-scroll-showcase.tsx` (its own `CSS` string and markup). The existing frame loop already computes the wipe, per-line reveal and note progress; it additionally writes `--t` per line and `--light` on the sheet, only when they change.

**Tech Stack:** React 19, Next 16, CSS (transform/opacity only per frame), Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-25-work-approach-sheet-design.md`

## Global Constraints
- Smoothness first: per-frame writes are transform/opacity/custom properties, only when changed; no layout per frame.
- Real copy only: the existing `statement` lines and `statementNote`.
- Violet palette from the loader (`#191022 → #0f0a16 → #08060c`, lavender `#bcaad0`, accent `#a68bc4`).
- Header stays light-on-dark through this beat (no `data-tone="invert"`).

## Review Focus
- Reduced motion / static fallback: the sheet is not shown; nothing must break when `statement` is empty.
- Mobile ≤ 760px: A above the copy, nothing overlapping, lines fit the width.
- Portal hole (clip-path evenodd) still opens through the new sheet.
- The glass A image must not load eagerly before the chapter is reached (lazy).
- Header and ticks stay readable over the dark sheet.

---

### Task 1: Dark Prism sheet

**Files:**
- Modify: `src/components/ui/prism-hero-scroll-showcase.tsx` (CSS string, sheet markup, wipe block in the frame loop)
- Test: `tests/portfolio.spec.ts` (WebGL work chapter test)

**Interfaces:**
- Produces: markup `.psx-sheet > .psx-prism (img.psx-prism__a, .psx-prism__beam, .psx-prism__spectrum > i×6) + .psx-copy (.psx-kicker, .psx-line[style --t] > .psx-line__edge, .psx-note)`; CSS vars `--t` (0..1 per line), `--light` (0..1 on the sheet).

- [ ] **Step 1: Failing test** — in the existing chapter test, after scrolling into the statement beat assert: `.psx-tri` count 0; `.psx-sheet` computed `background-image` contains `gradient`; `.psx-stage` has `data-tone="normal"`; `.psx-prism__a` exists with `loading="lazy"`.
- [ ] **Step 2: Run** `npx playwright test -g "WebGL work chapter" --project=desktop-chromium` → FAIL (`.psx-tri` present).
- [ ] **Step 3: Implement** markup + CSS + loop writes (`--t` per line from its reveal, `--light` from wipe→note progress), never set tone to `invert`.
- [ ] **Step 4: Run** the test again → PASS; then `npx tsc --noEmit`, `npm run lint`.
- [ ] **Step 5: Visual check** desktop 1440×900 and mobile 390×844 frames of the beat; frame-time check of the beat.
- [ ] **Step 6: Commit** `git add src/components/ui/prism-hero-scroll-showcase.tsx tests/portfolio.spec.ts`.
