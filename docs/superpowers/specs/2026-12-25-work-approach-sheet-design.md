# Work chapter "Approach" sheet: Prism redesign (short design)

## Intent
The statement step of the work chapter ("Small-team speed. / Studio-level care." plus the
supporting line) still looks like the showcase template it came from: a paper sheet, black
highlight boxes, a dot grid and a spinning wireframe triangle. It should belong to the Prism
world of the loader and hero (night-violet room, glass A, white beam, spectrum), with a
cleaner layout. The motion (sheet wipes up, lines reveal one by one, note fades in, the
centre opens into the portal) is already right and stays.

## Decisions (Abdullah)
- Dark: the sheet becomes a night-violet room like the loader, not paper.
- Animations stay as they are; theme and layout change.

## Approaches
1. **DOM/CSS, like the loader (chosen).** The pre-rendered glass A image, CSS beam and
   spectrum rays whose reach follows the scroll. Cheap, smooth (transform/opacity only),
   consistent with the loader.
2. Live WebGL glass A in the chapter's three.js scene: real refraction, but more GPU cost in
   the heaviest scene and far more work.
3. Reuse the hero's live glass canvas: couples two systems for one beat. Ruled out.

## Design
- **Sheet:** the same muted night-violet gradient as the loader (no paper, dot grid or
  triangle). The site header stays light-on-dark (no tone flip on this beat).
- **Copy (left):** a small "Approach" label, then the two lines as large Helvetica bold with
  no boxes: a light paper-to-lavender gradient fill and a soft violet depth shadow. Each
  line keeps its left-to-right reveal; a thin spectral light rides the reveal edge (it fades
  in and out over the line's reveal), as if the beam writes it. The supporting note is
  muted lavender.
- **Prism (right):** the glass A render with a soft halo and floor glow. A hairline white
  beam enters from the left behind the copy (low alpha) and meets the A; a muted six-ray
  spectrum leaves its far side. The rays' reach and fan follow the sheet's progress, so the
  light arrives as the lines are written and bends slightly as you scroll.
- **Mobile (<= 760px):** the A sits smaller at the top centre, the copy stacks below.
- **Kept:** the chapter's progress ticks (they belong to the whole chapter), the wipe, the
  line timing, the note and the portal opening.

## Constraints
- Smoothness first: per-frame work is transform/opacity and a few CSS variables, written
  only when they change; no layout per frame.
- Real content only (existing statement and positioning copy).
- Violet stays limited to this sheet (plus the hero/header/loader).

## Left to the builder
Exact sizes, colours within the loader's palette, ray angles.
