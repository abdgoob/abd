import { expect, test, type Locator, type Page } from "@playwright/test";
import { demoDays, DEMO_END } from "../src/components/activity/demo-year";
import { buildModel } from "../src/components/activity/skyline-model";

const projectSlugs = [
  "james-robbins",
  "crav",
  "vortex",
  "zens-den",
  "prodwb",
  "liberty-landscapes",
  "irish-house",
  "mccann-window",
] as const;

const liveProjectUrls = {
  "james-robbins": "https://jamescdrobbins.com/",
  crav: "https://www.cravburgers.shop/",
  vortex: "https://gym-vortex.vercel.app/",
  prodwb: "https://prodwb.vercel.app/",
  "liberty-landscapes": "https://liberty-mockup.vercel.app/",
  "irish-house": "https://irish-no-refest.vercel.app/",
  "mccann-window": "https://mobile-mockup-orpin.vercel.app/",
} as const satisfies Partial<Record<(typeof projectSlugs)[number], string>>;

const liveProjectSlugs: ReadonlySet<(typeof projectSlugs)[number]> = new Set(
  Object.keys(liveProjectUrls) as (keyof typeof liveProjectUrls)[],
);

const flagshipSlugs = ["james-robbins", "crav", "prodwb", "mccann-window"] as const;
const archiveSlugs = ["vortex", "zens-den", "liberty-landscapes", "irish-house"] as const;
/** Header tone over each flagship scene: paper text on the dark ones. */
const flagshipTone = { "james-robbins": "invert", crav: null, prodwb: "invert", "mccann-window": null } as const;

const whatsappUrl = "https://wa.me/923342239574";
const calendlyUrl = "https://calendly.com/availabdullah/30min";

async function waitForExperience(page: Page) {
  await expect(page.locator(".page-loader")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("body")).toHaveAttribute("data-experience-ready", "true");
}

/** Scrolls straight to a flagship scene's anchor; `at` is how far into the scene (0..1). */
async function scrollToScene(page: Page, slug: string, at = 0.02) {
  await page.evaluate(
    ([id, at]) => {
      const anchor = document.getElementById(id);
      if (!anchor) throw new Error(`missing #${id}`);
      const rect = anchor.getBoundingClientRect();
      const top = Math.round(rect.top + window.scrollY + rect.height * at);
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top, immediate: true } }));
    },
    [`work-${slug}`, at] as const,
  );
}

async function expectHeaderTone(page: Page, tone: "invert" | null) {
  if (tone) await expect(page.locator("html")).toHaveAttribute("data-header-tone", tone);
  else await expect(page.locator("html")).not.toHaveAttribute("data-header-tone", "invert");
}

async function expectSectionInViewport(page: Page, selector: string) {
  await expect
    .poll(() =>
      page.locator(selector).evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.top < window.innerHeight * 0.35 && bounds.bottom > 0;
      }),
    )
    .toBe(true);
}

async function expectExternal(link: Locator, href: string) {
  await expect(link).toHaveAttribute("href", href);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(link).toHaveAttribute("rel", /noreferrer/);
}

test("homepage is one ordered eight-project experience with honest contact UI", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  await expect(page).toHaveTitle(/Abdullah.*Creative Developer/i);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Hi, I'm\s*Abdullah/i);

  const sectionOrder = await page.locator("main > section").evaluateAll((sections) =>
    sections.map((section) => section.id),
  );
  expect(sectionOrder).toEqual(["home", "selected-work", "activity", "services", "process", "about", "contact"]);

  // Every project is on the homepage: four flagship scenes, in order, then the archive.
  const scenes = page.locator("#selected-work [data-flagship]");
  expect(await scenes.evaluateAll((items) => items.map((item) => item.getAttribute("data-flagship")))).toEqual(flagshipSlugs);
  const archive = page.locator("#selected-work [data-archive-item]");
  expect(await archive.evaluateAll((items) => items.map((item) => item.getAttribute("data-archive-item")))).toEqual(archiveSlugs);
  expect([...flagshipSlugs, ...archiveSlugs].sort()).toEqual([...projectSlugs].sort());
  await expect(page.locator("[data-work-item], .work-chapter__list")).toHaveCount(0);
  await expect(page.locator('a[href^="/work/"]')).toHaveCount(0);
  // The old "All projects" index is gone.
  await expect(page.locator("#all-work, [data-project-index], [data-project-row]")).toHaveCount(0);

  const visibleCopy = await page.locator("body").innerText();
  expect(visibleCopy).not.toMatch(/concept project|demo project|fake project|mock project/i);
  expect(visibleCopy).not.toMatch(/testimonial|award|starting at/i);
  await expect(page.locator(".pricing-list")).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveCount(0);
  expect(await page.locator(`a[href="${whatsappUrl}"]`).count()).toBeGreaterThanOrEqual(3);
});

test("final contact gives Calendly priority while keeping WhatsApp easy to reach", async ({
  page,
}, testInfo) => {
  await page.goto("/?webgl-off#contact");
  await waitForExperience(page);

  const contact = page.locator("#contact");
  const actions = contact.locator(".contact-section__actions");
  const bookCall = contact.locator('[data-contact-action="calendly"]');
  const whatsapp = contact.locator('[data-contact-action="whatsapp"]');

  await expect(contact.getByRole("heading", { level: 2 })).toHaveText("Let's make it impossible to ignore.");
  await expect(actions.getByRole("link")).toHaveCount(2);
  await expectExternal(bookCall, calendlyUrl);
  await expectExternal(whatsapp, whatsappUrl);
  await expect(bookCall).toHaveText(/Book a call\s*↗/i);
  await expect(whatsapp).toHaveText(/WhatsApp me\s*↗/i);

  const geometry = await contact.evaluate((section) => {
    const copy = section.querySelector<HTMLElement>(".contact-section__footer > p")!;
    const actionGroup = section.querySelector<HTMLElement>(".contact-section__actions")!;
    const actionLinks = Array.from(
      section.querySelectorAll<HTMLElement>(".contact-section__action"),
    );
    const copyBounds = copy.getBoundingClientRect();
    const groupBounds = actionGroup.getBoundingClientRect();

    return {
      copyRight: copyBounds.right,
      copyBottom: copyBounds.bottom,
      groupLeft: groupBounds.left,
      groupTop: groupBounds.top,
      groupWidth: groupBounds.width,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      actionWidths: actionLinks.map((link) => link.getBoundingClientRect().width),
      actionHeights: actionLinks.map((link) => link.getBoundingClientRect().height),
      actionOpacities: actionLinks.map((link) => Number.parseFloat(getComputedStyle(link).opacity)),
    };
  });

  expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(Math.min(...geometry.actionHeights)).toBeGreaterThanOrEqual(60);
  expect(geometry.actionOpacities).toEqual([1, 1]);

  if (testInfo.project.name === "mobile-chromium") {
    expect(geometry.groupTop).toBeGreaterThan(geometry.copyBottom);
    for (const width of geometry.actionWidths) {
      expect(Math.abs(width - geometry.groupWidth)).toBeLessThanOrEqual(1);
    }
  } else {
    expect(geometry.groupLeft).toBeGreaterThan(geometry.copyRight);
  }
});

test("live project sites are external and exact", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  for (const [slug, url] of Object.entries(liveProjectUrls)) {
    const link = page.locator(`[data-project-live="${slug}"]`);
    await expectExternal(link, url);
    await expect(link).toContainText("View live site");
  }
  await expect(page.locator("[data-project-live]")).toHaveCount(liveProjectSlugs.size);
});

test("hash navigation, direct contact, and browser history stay on the homepage", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  await page.locator('[data-scroll-nav="work"]').click();
  await expect(page).toHaveURL(/#selected-work$/);
  await expectSectionInViewport(page, "#selected-work");

  await page.locator('[data-scroll-nav="services"]').click();
  await expect(page).toHaveURL(/#services$/);
  await expectSectionInViewport(page, "#services");

  await page.locator('[data-scroll-nav="info"]').click();
  await expect(page).toHaveURL(/#about$/);
  await expectSectionInViewport(page, "#about");

  await page.goBack();
  await expect(page).toHaveURL(/#services$/);
  await expectSectionInViewport(page, "#services");
  await page.goForward();
  await expect(page).toHaveURL(/#about$/);

  await page.goto("/?webgl-off#contact");
  await waitForExperience(page);
  await expectSectionInViewport(page, "#contact");
  expect(new URL(page.url()).pathname).toBe("/");
});

test("legacy project URLs return not found", async ({ page }) => {
  for (const route of ["/work/crav", "/work/zens-den"]) {
    const response = await page.request.get(route);
    expect(response.status()).toBe(404);
  }
});

test("no-WebGL keeps the full flagship experience", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  const chapter = page.locator("#selected-work");
  await expect(chapter).toHaveAttribute("data-mode", "static");
  await expect(chapter.locator(".psx, canvas")).toHaveCount(0);
  // The opener is a composition (the WORK word over the rendered glass A), not a list.
  const opener = chapter.locator("[data-static-opener]");
  await expect(opener).toContainText(/work/i);
  await expect(opener.locator("img")).toBeVisible();
  await expect(chapter.locator("[data-static-sheet]")).toContainText("Small-team speed.");
  await expect(chapter.locator("[data-work-item], .work-chapter__list")).toHaveCount(0);

  // The flagships are the same pinned, scroll-driven stage as with WebGL.
  const flagships = chapter.locator("[data-flagships]");
  await expect(flagships).toHaveAttribute("data-motion", "full");
  await expect(flagships.locator(".flagships__stage")).toHaveCSS("position", "sticky");
  await scrollToScene(page, "james-robbins");
  await expect(page.locator('[data-flagship="james-robbins"]')).toHaveAttribute("data-active", "true");
  await scrollToScene(page, "prodwb", 0.5);
  await expect(page.locator('[data-flagship="prodwb"]')).toHaveAttribute("data-active", "true");
  await expect(page.locator('[data-flagship="james-robbins"]')).toBeHidden();
  await expectHeaderTone(page, "invert");

  // The opener's skip link still reaches GitHub activity.
  await page.evaluate(() => window.scrollTo(0, 0));
  await opener.locator('a[href="#activity"]').click();
  await expect(page).toHaveURL(/#activity$/);
  await expectSectionInViewport(page, "#activity");
});

test("chapter index jumps to each flagship scene", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop-webkit", "covered by the chromium projects");
  await page.goto("/?webgl-off#work-james-robbins");
  await waitForExperience(page);

  const index = page.locator("[data-chapter-index]");
  await expect(page.locator('[data-flagship="james-robbins"]')).toHaveAttribute("data-active", "true");
  await expect(index).toBeVisible();
  for (const slug of [...flagshipSlugs.slice(1), flagshipSlugs[0]]) {
    await index.locator(`[data-index-item="${slug}"]`).click();
    await expect(page.locator(`[data-flagship="${slug}"]`)).toHaveAttribute("data-active", "true", { timeout: 4_000 });
    await expect(index.locator(`[data-index-item="${slug}"]`)).toHaveAttribute("aria-current", "step");
    await expectHeaderTone(page, flagshipTone[slug]);
  }
  await index.locator('[data-index-item="archive"]').click();
  await expectSectionInViewport(page, "#work-archive");
  await expectHeaderTone(page, null);
});

test("every handover is a continuous wipe with no scene showing through another", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  // Scenes are sealed layers: nothing inside one can paint over the next.
  for (const slug of flagshipSlugs) await expect(page.locator(`[data-flagship="${slug}"]`)).toHaveCSS("isolation", "isolate");

  const pairs = [
    ["james-robbins", "crav"],
    ["crav", "prodwb"],
    ["prodwb", "mccann-window"],
  ] as const;
  for (const [from, to] of pairs) {
    const shares: number[] = [];
    for (const at of [0.02, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.98]) {
      await page.evaluate(
        ([from, to, at]) => {
          const a = document.getElementById(`work-${from}`)!.getBoundingClientRect();
          const b = document.getElementById(`work-${to}`)!.getBoundingClientRect();
          const top = Math.round(a.bottom + window.scrollY + (b.top - a.bottom) * at);
          window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top, immediate: true } }));
        },
        [from, to, at] as const,
      );
      // How much of the stage the incoming scene covers, once the smoothing has settled.
      const read = () =>
        page.evaluate((slug) => {
          const el = document.querySelector<HTMLElement>(`[data-flagship="${slug}"]`)!;
          const inset = /inset\(([^)]+)\)/.exec(el.style.getPropertyValue("clip-path"));
          if (!inset) return NaN;
          // Serialised as short as possible: "0px 25%" is top/bottom and right/left.
          const [, right, , left = right] = inset[1].split(" ").map(parseFloat);
          return 100 - right - left;
        }, to);
      // Position follows the scroll on one smooth curve, so it is known at every point.
      const expected = 100 * at * at * (3 - 2 * at);
      await expect.poll(async () => Math.abs((await read()) - expected), { message: `${from} -> ${to} at ${at}` }).toBeLessThan(1.5);
      shares.push(await read());
      // Both scenes are fully opaque throughout: no cross-fade ghosts.
      for (const slug of [from, to]) {
        await expect(page.locator(`[data-flagship="${slug}"]`)).toHaveCSS("opacity", "1");
        await expect(page.locator(`[data-flagship="${slug}"]`)).toHaveCSS("visibility", "visible");
      }
    }
    const label = `${from} -> ${to}: ${shares.map((v) => v.toFixed(1)).join(", ")}`;
    expect(shares[0], label).toBeLessThan(3);
    expect(shares.at(-1), label).toBeGreaterThan(97);
    for (let i = 1; i < shares.length; i++) {
      expect(shares[i], label).toBeGreaterThan(shares[i - 1]);
      expect(shares[i] - shares[i - 1], label).toBeLessThan(26);
    }
  }
});

test("the CRAV step in hand stands out from its neighbours", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "phones show the ticket list and one phone instead");
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  const steps = page.locator('[data-flagship="crav"] [data-step] .fs-step__card');
  await expect(steps).toHaveCount(5);
  for (const [width, height] of [
    [1892, 700],
    [1100, 700],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (let current = 0; current < 5; current += 1) {
      const label = `step ${current + 1} at ${width}x${height}`;
      await scrollToScene(page, "crav", (current + 0.5) / 5);
      // Drawn size against layout size: 1 for the step in hand, clearly less for the others.
      await expect
        .poll(
          () =>
            steps.evaluateAll(
              (els, current) =>
                els.every((el, index) => {
                  const scale = el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth;
                  return index === current ? scale > 0.99 : scale > 0.7 && scale < 0.85;
                }),
              current,
            ),
          { message: label },
        )
        .toBe(true);
      // Prominent, but clear of its neighbours, the copy above and the chapter index below.
      const shots = await page
        .locator('[data-flagship="crav"] [data-step] :is(.fs-step__shot, .fs-phone)')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => [r.left, r.right]));
      for (let i = 1; i < shots.length; i += 1) expect(shots[i][0], label).toBeGreaterThan(shots[i - 1][1]);
      // The whole order is on screen at once, whichever step is in hand.
      expect(shots[0][0], label).toBeGreaterThanOrEqual(0);
      expect(shots[4][1], label).toBeLessThanOrEqual(width);
      const card = (await steps.nth(current).boundingBox())!;
      const copy = (await page.locator('[data-flagship="crav"] [data-flagship-copy]').boundingBox())!;
      const index = (await page.locator("[data-chapter-index]").boundingBox())!;
      expect(card.y, label).toBeGreaterThanOrEqual(copy.y + copy.height);
      expect(card.y + card.height, label).toBeLessThanOrEqual(index.y);
      expect(card.x, label).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width, label).toBeLessThanOrEqual(width);
      expect(copy.x + copy.width, label).toBeLessThanOrEqual(width);
    }
  }
});

test("project dialog opens from button and hash, traps and restores focus", async ({ page }, testInfo) => {
  await page.goto("/?webgl-off#work-crav");
  await waitForExperience(page);
  const scene = page.locator('[data-flagship="crav"]');
  await expect(scene).toHaveAttribute("data-active", "true");

  const opener = scene.locator("[data-flagship-explore]");
  await opener.click();
  const dialog = page.locator("dialog[data-project-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-slug", "crav");
  await expect(page).toHaveURL(/#work\/crav$/);
  await expectExternal(dialog.locator("[data-dialog-live]"), liveProjectUrls.crav);
  await expect(dialog.locator("[data-preview] img")).toBeVisible();
  await expect(dialog.locator("[data-dialog-tech] li")).toHaveText(["Next.js"]);

  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("dialog[open]")))).toBe(true);
  }
  const y = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThanOrEqual(2);
  await expect(page).not.toHaveURL(/#work\//);

  // A shared link opens the breakdown on load, over its own scene.
  await page.goto("/?webgl-off&shared#work/mccann-window");
  await waitForExperience(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-slug", "mccann-window");
  await expect(page.locator('[data-flagship="mccann-window"]')).toHaveAttribute("data-active", "true");

  // The McCann preview taps through the real planner and stops before anything is sent.
  const steps = dialog.locator("[data-preview-step]");
  await expect(steps).toHaveAttribute("data-preview-step", "0");
  for (const next of ["1", "2", "3"]) {
    await dialog.locator("[data-preview-next]").click();
    await expect(steps).toHaveAttribute("data-preview-step", next);
  }
  await expect(dialog.locator("[data-preview-next]")).toHaveCount(0);
  await expectExternal(dialog.locator("[data-preview-live]"), liveProjectUrls["mccann-window"]);

  await dialog.getByRole("button", { name: /close/i }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("iframe")).toHaveCount(0);
  if (testInfo.project.name !== "desktop-chromium") return;

  // A hash change opens it too.
  await page.goto("/?webgl-off&shared#work/prodwb");
  await expect(dialog).toHaveAttribute("data-slug", "prodwb");
  await expect(dialog).toBeVisible();
});

test("archive lists exactly the four other projects", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  const rows = page.locator("#work-archive [data-archive-item]");
  expect(await rows.evaluateAll((items) => items.map((item) => item.getAttribute("data-archive-item")))).toEqual(archiveSlugs);
  const zens = page.locator('#work-archive [data-archive-item="zens-den"]');
  await expect(zens.locator("a")).toHaveCount(0);
  await expect(zens).toContainText(/concept artwork/i);
  for (const slug of ["vortex", "liberty-landscapes", "irish-house"] as const) {
    await expectExternal(page.locator(`[data-archive-item="${slug}"] [data-project-live="${slug}"]`), liveProjectUrls[slug]);
  }
});

test("no part of a scene shows once the scroll has left it", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  // Visit every scene first, then come back: whatever a scene switched on must go dark with it.
  for (const slug of [...flagshipSlugs, ...[...flagshipSlugs].reverse()]) {
    await scrollToScene(page, slug, 0.5);
    await expect(page.locator(`[data-flagship="${slug}"]`)).toHaveAttribute("data-active", "true");
    await expect
      .poll(() =>
        page.locator("[data-flagship]").evaluateAll(
          (scenes, slug) =>
            scenes
              .filter((scene) => (scene as HTMLElement).dataset.flagship !== slug)
              .flatMap((scene) => [scene, ...scene.querySelectorAll("*")])
              .filter((el) => getComputedStyle(el).visibility === "visible").length,
          slug,
        ),
      { message: `leftovers over ${slug}` })
      .toBe(0);
  }
});

test("PRODWB dissolves from section to section without a cut", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  const clips = page.locator('[data-flagship="prodwb"] [data-clip]');
  for (const next of [1, 2]) {
    for (const i of [-8, -6, -4, -2, 0, 2, 4, 6, 8]) {
      const pos = next + i * 0.04;
      await scrollToScene(page, "prodwb", 0.02 + (0.96 * pos) / 3);
      // One smooth curve over almost half a section, with the outgoing section whole underneath.
      const t = Math.min(1, Math.max(0, (pos - next + 0.24) / 0.48));
      await expect
        .poll(() => clips.nth(next).evaluate((el) => Number(getComputedStyle(el).opacity)), { message: `section ${next + 1} at ${pos}` })
        .toBeCloseTo(t * t * (3 - 2 * t), 1);
      await expect(clips.nth(next - 1)).toHaveCSS("opacity", "1");
    }
  }
});

test("McCann's phone comes out of the window and its page scrolls", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  const scene = page.locator('[data-flagship="mccann-window"]');
  const phone = scene.locator("[data-phone]");
  const width = () => phone.evaluate((el) => el.getBoundingClientRect().height);
  const read = () =>
    scene.evaluate((el) => {
      const m = (s: string) => new DOMMatrix(getComputedStyle(el.querySelector(s)!).transform);
      return { scrolled: -m("[data-column]").m42, turned: Math.abs(m("[data-phone]").m13), size: m("[data-phone]").m22, door: m("[data-door]").m11 };
    });
  await scrollToScene(page, "mccann-window", 0);
  await expect.poll(async () => (await read()).size).toBeLessThan(0.7);
  expect((await read()).door).toBeGreaterThan(0.99);
  const inside = await width();
  await scrollToScene(page, "mccann-window", 0.34);
  // Sashes open, the phone larger, turned in space, and still at the top of its page.
  await expect.poll(async () => (await read()).door).toBeLessThan(0.15);
  await expect.poll(async () => (await read()).turned).toBeGreaterThan(0.2);
  expect(await width()).toBeGreaterThan(inside * 1.2);
  let last = (await read()).scrolled;
  for (const at of [0.5, 0.65, 0.8, 0.98]) {
    await scrollToScene(page, "mccann-window", at);
    await expect.poll(async () => (await read()).scrolled, { message: `at ${at}` }).toBeGreaterThan(last + 40);
    await page.waitForTimeout(400);
    last = (await read()).scrolled;
    // In front of the frame, never over the chapter index.
    const box = (await phone.boundingBox())!;
    expect(box.y + box.height, `phone at ${at}`).toBeLessThanOrEqual((await page.locator("[data-chapter-index]").boundingBox())!.y);
  }
  await expect(scene.locator("[data-window-step]").last()).toHaveAttribute("data-current", "");
  await scrollToScene(page, "mccann-window", 0);
  await expect.poll(async () => (await read()).scrolled).toBeLessThan(1);
});

test("James' frames keep clear of his name and the copy", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "phones scroll one column of frames instead");
  await page.goto("/?webgl-off");
  await waitForExperience(page);
  for (const [width, height] of [
    [1897, 820],
    [1440, 900],
    [1100, 700],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const at of [0.05, 0.5, 0.95]) {
      await scrollToScene(page, "james-robbins", at);
      await page.waitForTimeout(500);
      const box = await page.locator('[data-flagship="james-robbins"]').evaluate((scene) => {
        const r = (el: Element) => el.getBoundingClientRect();
        const frames = [...scene.querySelectorAll("[data-frame]")].map(r);
        return {
          widest: Math.max(...frames.map((f) => f.width)),
          name: r(scene.querySelector("h3")!).bottom,
          top: Math.min(...frames.map((f) => f.top)),
          bottom: Math.max(...frames.map((f) => f.bottom)),
          copy: r(scene.querySelector(".fs-exhibition__copy")!).top,
        };
      });
      const label = `${width}x${height} at ${at}`;
      expect(box.widest, label).toBeGreaterThan(height > 480 ? width * 0.33 : 120);
      expect(box.top, label).toBeGreaterThanOrEqual(box.name);
      expect(box.bottom, label).toBeLessThanOrEqual(box.copy);
    }
  }
});

test("the demo year is dense, spread over every month and reproducible", async ({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  const days = demoDays();
  expect(demoDays()).toEqual(days);
  expect(days).toHaveLength(365);
  const { stats, cells } = buildModel(days, DEMO_END);
  expect(stats.total).toBeGreaterThanOrEqual(870);
  expect(stats.total).toBeLessThanOrEqual(930);
  expect(stats.activeDays).toBeGreaterThanOrEqual(200);
  expect(stats.activeDays).toBeLessThanOrEqual(280);
  for (let month = 1; month <= 12; month += 1) {
    const active = cells.filter((cell) => cell.count > 0 && Number(cell.date.slice(5, 7)) === month);
    expect(active.length, `month ${month}`).toBeGreaterThanOrEqual(12);
  }
  // Occasional skyscrapers over a varied city.
  const towers = cells.filter((cell) => cell.count >= stats.busiest.count * 0.6).length;
  expect(towers).toBeGreaterThanOrEqual(6);
  expect(towers).toBeLessThanOrEqual(24);
  expect(new Set(cells.map((cell) => cell.count)).size).toBeGreaterThanOrEqual(10);
});

test("GitHub activity shows one labelled skyline, with no second view", async ({ page }, testInfo) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  const section = page.locator("#activity");
  await expect(section.getByRole("heading", { level: 2 })).toBeAttached();
  await expectExternal(section.locator(".activity__profile"), "https://github.com/abdgoob");

  // A pinned stage: the section is several viewports of scroll with a sticky stage inside.
  const span = await section.evaluate((element) => (element as HTMLElement).offsetHeight / window.innerHeight);
  expect(span).toBeGreaterThan(testInfo.project.name === "mobile-chromium" ? 2 : 2.5);
  await expect(section.locator(".activity__stage")).toHaveCSS("position", "sticky");

  const scrollTo = (fraction: number) =>
    section.evaluate((element, at) => {
      const travel = (element as HTMLElement).offsetHeight - window.innerHeight;
      window.dispatchEvent(
        new CustomEvent("portfolio:scroll-to", {
          detail: { top: element.getBoundingClientRect().top + window.scrollY + travel * at, immediate: true },
        }),
      );
    }, fraction);
  const expectStats = async () => {
    const stats = section.locator("[data-activity-stat]");
    await expect(stats).toHaveCount(3);
    for (const stat of await stats.all()) {
      const target = await stat.getAttribute("data-activity-stat");
      await expect(stat.locator("[data-activity-value]")).toHaveText(Number(target).toLocaleString("en-US"));
      await expect.poll(() => stat.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.99);
    }
  };

  // The start of the scroll: nothing counted or written yet.
  await scrollTo(0);
  await expect.poll(() => section.locator("[data-activity-stat]").first().evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.05);

  // One view only, which says what it is, and every number comes from its own dataset.
  await scrollTo(1);
  await expect(section.locator(".activity__kicker")).toHaveText("GitHub activity");
  await expect(section.getByText(/skyline demo|live github/i)).toHaveCount(0);
  await expect(section.locator(".activity__views")).toHaveCount(0);
  await expect(section.locator("[data-activity-note]")).toBeVisible();
  await expect(section.locator("[data-activity-note]")).toContainText(/simulated.*not my GitHub statistics/i);
  await expectStats();
  const { stats: year } = buildModel(demoDays(), DEMO_END);
  await expect(section.locator("[data-activity-total]")).toHaveText(String(year.total));
  const targets = await section.locator("[data-activity-stat]").evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.activityStat)));
  expect(targets).toEqual([year.activeDays, year.busiest.count, year.longest.days]);
  await expect(section.locator("canvas")).toHaveAttribute("role", "img");
  await expect(section.locator("canvas")).toHaveAttribute("aria-label", new RegExp(`^${year.total} simulated contributions`));
});

test("WebGL work chapter opens with the prism and Approach sheet, then hands the portal to the flagship stage", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.goto("/");
  await waitForExperience(page);

  const chapter = page.locator("#selected-work");
  const mode = await chapter.getAttribute("data-mode");
  test.skip(mode !== "engine", "WebGL is unavailable in this browser");

  // Fractions below are of the engine's own scroll track, not of the whole chapter.
  const track = chapter.locator(".work-chapter__track");
  await track.evaluate((element) => {
    window.dispatchEvent(
      new CustomEvent("portfolio:scroll-to", {
        detail: { top: element.getBoundingClientRect().top + window.scrollY + window.innerHeight, immediate: true },
      }),
    );
  });
  await expect(chapter.locator(".psx")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });

  // The eight-project carousel and the curved-screen showcase are gone from the engine.
  await expect(chapter.locator(".psx-meta, .psx-nav, .psx-svc")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next project" })).toHaveCount(0);
  // Its track is shorter than the old 1500vh, paced for the opener, the sheet and the portal.
  const trackViewports = await track.evaluate((element) => (element as HTMLElement).offsetHeight / window.innerHeight);
  expect(trackViewports).toBeGreaterThan(4);
  expect(trackViewports).toBeLessThan(8);
  await expect(page.locator("html")).toHaveAttribute("data-header-tone", "invert");

  // The statement sheet is a dark prism room: no wireframe triangle, the glass A refracting the
  // light, gradient lines written by a spectral edge, and the header stays light over it.
  const sheet = chapter.locator(".psx-sheet");
  await expect(sheet.locator(".psx-tri")).toHaveCount(0);
  await expect(sheet.locator(".psx-prism__glass img")).toHaveAttribute("loading", "lazy");
  await expect(sheet.locator(".psx-prism__spectrum i")).toHaveCount(6);
  for (const fraction of [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8]) {
    await track.evaluate((element, at) => {
      const span = (element as HTMLElement).offsetHeight - window.innerHeight;
      window.dispatchEvent(
        new CustomEvent("portfolio:scroll-to", {
          detail: { top: element.getBoundingClientRect().top + window.scrollY + span * at, immediate: true },
        }),
      );
    }, fraction);
    await page.waitForTimeout(250);
    const written = await sheet.evaluate((element) =>
      getComputedStyle(element).visibility === "visible" &&
      Number(getComputedStyle(element.querySelector(".psx-prism__inner")!).opacity) > 0.99,
    );
    if (written) break;
  }
  await expect(sheet).toHaveCSS("visibility", "visible");
  expect(await sheet.locator(".psx-sheet__room").evaluate((element) => getComputedStyle(element).backgroundImage)).toContain("gradient");
  await expect(sheet.locator(".psx-line__text")).toHaveText(["Small-team speed.", "Studio-level care."]);
  await expect(chapter.locator(".psx-stage")).toHaveAttribute("data-tone", "normal");
  await expect(page.locator("html")).toHaveAttribute("data-header-tone", "invert");

  // The portal settles on James's black and hands over to the pinned flagship stage.
  await track.evaluate((element) => {
    const span = (element as HTMLElement).offsetHeight - window.innerHeight;
    window.dispatchEvent(
      new CustomEvent("portfolio:scroll-to", {
        detail: { top: element.getBoundingClientRect().top + window.scrollY + span, immediate: true },
      }),
    );
  });
  await page.waitForTimeout(400);
  const stage = chapter.locator("[data-flagships] .flagships__stage");
  await expect(stage).toHaveCSS("position", "sticky");
  await expect(chapter.locator('[data-flagship="james-robbins"]')).toHaveAttribute("data-active", "true");
  await scrollToScene(page, "james-robbins", 0.3);
  await expect(stage).toBeInViewport({ ratio: 0.95 });
  await expect(page.locator("html")).toHaveAttribute("data-header-tone", "invert");
});

test("reduced motion keeps the hero static and inline work usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await waitForExperience(page);

  const visual = page.locator("[data-hero-visual]");
  await expect(visual).toHaveAttribute("data-hero-visual-state", /ready|fallback/);
  await expect(visual).toHaveAttribute("data-motion-profile", "static");
  await expect(visual).toHaveAttribute("data-pointer-state", "disabled");
  await expect(page.locator("[data-target-cursor]")).toHaveCount(0);
  // Reduced motion: the glass A is the still poster; no WebGL anywhere in the hero.
  await expect(page.locator("[data-hero]")).toHaveAttribute("data-hero-glass", "poster");
  await expect(page.locator("[data-hero] canvas, .hero-glass-overlay")).toHaveCount(0);
  await expect(page.locator("[data-hero-glass-poster] img")).toBeVisible();
  await expect(page.locator("[data-hero-marquee], [data-marquee-group]")).toHaveCount(0);

  // Every project stays on the page, and the activity section is laid out in place, fully written.
  await expect(page.locator("#selected-work")).toHaveAttribute("data-mode", "static");
  await expect(page.locator("#selected-work [data-flagship]")).toHaveCount(flagshipSlugs.length);
  await expect(page.locator("#selected-work [data-archive-item]")).toHaveCount(archiveSlugs.length);
  const activity = page.locator("#activity");
  await expect(activity.locator(".activity__stage")).not.toHaveCSS("position", "sticky");
  for (const stat of await activity.locator("[data-activity-stat]").all()) {
    await expect(stat).toHaveCSS("opacity", "1");
  }
});

test("readable hero without marquee, cursor glow or custom cursor", async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name === "mobile-chromium";

  await page.addInitScript(() => {
    const target = window as typeof window & { __heroPhases?: string[] };
    target.__heroPhases = [];
    window.addEventListener("portfolio:hero-intro-phase", ((event: CustomEvent) => {
      target.__heroPhases?.push(String(event.detail?.phase));
    }) as EventListener);
  });
  await page.goto("/");
  await waitForExperience(page);

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Hi, I'm.*Abdullah/i,
    }),
  ).toHaveCount(1);
  // The name is real text: the glass A keeps a visually hidden "A" in its slot.
  const name = page.locator(".hero__title-name");
  expect((await name.textContent())?.trim()).toBe("Abdullah");
  await expect(name.locator(".sr-only")).toHaveText("A");

  expect(
    await page.evaluate(() => {
      const target = window as typeof window & { __heroPhases?: string[] };
      return target.__heroPhases;
    }),
  ).toEqual([
    // The glass A leaves the loader first and lands in the name as it rises.
    "glass",
    "navigation",
    "title",
    "avatar",
    "rolling",
    "support",
    "complete",
  ]);

  const visual = page.locator("[data-hero-visual]");
  await expect(visual).toHaveAttribute("aria-hidden", "true");
  await expect(visual).toHaveAttribute("data-hero-visual-state", "ready");
  await expect(visual).toHaveAttribute("data-motion-profile", "animated");
  // The glass A renders live in one hero canvas (or, if WebGL is slow to start, as the poster).
  const hero = page.locator("[data-hero]");
  await expect(hero).toHaveAttribute("data-hero-glass", /^(live|poster)$/);
  const glassLive = (await hero.getAttribute("data-hero-glass")) === "live";
  await expect(page.locator("[data-hero] canvas.hero-glass__canvas")).toHaveCount(glassLive ? 1 : 0);
  await expect(page.locator("[data-hero] canvas")).toHaveCount(glassLive ? 1 : 0);

  // Removed on request: the text marquee, the cursor glow on the name and the custom cursor.
  await expect(
    page.locator("[data-hero-marquee], [data-marquee-group], .hero-screen"),
  ).toHaveCount(0);
  await expect(page.getByText(/CREATIVE DEVELOPMENT/i)).toHaveCount(0);
  expect(
    await name.evaluate((element) => getComputedStyle(element, "::after").content),
  ).toMatch(/^(none|normal)$/);
  await expect(name).not.toHaveAttribute("data-color-reveal", /.*/);
  await expect(page.locator("[data-target-cursor], .target-cursor-wrapper")).toHaveCount(0);
  await expect(page.locator(".cursor-target")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/target-cursor-active/);
  expect(
    await page.locator("body").evaluate((element) => getComputedStyle(element).cursor),
  ).not.toBe("none");

  // Only the first A is glass; the rest of the word stays solid type.
  await expect(name.locator("[data-hero-glass-box]")).toHaveCount(1);
  await expect(name.locator("[data-hero-glass-box]")).toBeVisible();
  await expect(page.locator("[data-hero-prism-a], [data-hero-prism]")).toHaveCount(0);
  await expect(name.locator(".hero__name-rest")).toHaveCSS("color", "rgb(16, 16, 16)");

  const avatar = page.locator("[data-hero-avatar-image]");
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveAttribute("width", "790");
  await expect(avatar).toHaveAttribute("height", "1852");
  const avatarState = await avatar.evaluate((image: HTMLImageElement) => ({
    complete: image.complete,
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    objectFit: getComputedStyle(image).objectFit,
  }));
  expect(avatarState.complete).toBe(true);
  expect(avatarState.naturalWidth).toBeGreaterThan(0);
  expect(
    avatarState.naturalWidth / avatarState.naturalHeight,
  ).toBeCloseTo(790 / 1852, 2);
  expect(avatarState.objectFit).toBe("contain");

  const geometry = await page.evaluate(() => {
    const hero = document.querySelector<HTMLElement>("[data-hero]")!;
    const intro = document.querySelector<HTMLElement>(".hero__title-intro")!;
    const name = document.querySelector<HTMLElement>(".hero__title-name")!;
    const rest = document.querySelector<HTMLElement>(".hero__name-rest")!;
    const layer = document.querySelector<HTMLElement>(".hero-visual");
    const avatarRoot = document.querySelector<HTMLElement>(".hero__avatar");
    const support = document.querySelector<HTMLElement>(".hero__footer > p")!;
    const actions = document.querySelector<HTMLElement>(".hero__actions")!;
    const heroBounds = hero.getBoundingClientRect();
    const introBounds = intro.getBoundingClientRect();
    const nameBounds = name.getBoundingClientRect();
    const restBounds = rest.getBoundingClientRect();
    const avatarBounds = avatarRoot?.getBoundingClientRect();
    const supportBounds = support.getBoundingClientRect();
    const actionsBounds = actions.getBoundingClientRect();
    const intersectionArea = (a: DOMRect, b: DOMRect) =>
      Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
      Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const restArea = Math.max(restBounds.width * restBounds.height, 1);
    return {
      layer: Number(getComputedStyle(layer!).zIndex),
      avatar: Number(getComputedStyle(avatarRoot!).zIndex),
      introWidth: introBounds.width,
      introFontSize: Number.parseFloat(getComputedStyle(intro).fontSize),
      nameWidth: nameBounds.width,
      nameFontSize: Number.parseFloat(getComputedStyle(name).fontSize),
      nameInsideHero:
        nameBounds.left >= heroBounds.left - 1 &&
        nameBounds.right <= heroBounds.right + 1 &&
        nameBounds.top >= heroBounds.top - 1 &&
        nameBounds.bottom <= heroBounds.bottom + 1,
      // The avatar leans on the glass A; it must not cover "BDULLAH".
      avatarNameOverlapRatio: avatarBounds
        ? intersectionArea(avatarBounds, restBounds) / restArea
        : 1,
      supportAvatarOverlap: avatarBounds
        ? intersectionArea(supportBounds, avatarBounds)
        : 1,
      actionsAvatarOverlap: avatarBounds
        ? intersectionArea(actionsBounds, avatarBounds)
        : 1,
    };
  });
  // Avatar above the glass layer, so he leans in front of the A.
  expect(geometry.layer).toBeLessThan(geometry.avatar);
  expect(geometry.nameInsideHero).toBe(true);
  expect(geometry.nameWidth).toBeGreaterThan(geometry.introWidth * 1.8);
  expect(geometry.nameFontSize).toBeGreaterThan(geometry.introFontSize * 1.5);
  expect(geometry.avatarNameOverlapRatio).toBeLessThanOrEqual(0.04);
  expect(geometry.supportAvatarOverlap).toBe(0);
  expect(geometry.actionsAvatarOverlap).toBe(0);

  await expectExternal(
    page.locator("[data-hero]").getByRole("link", { name: /WhatsApp me/i }),
    whatsappUrl,
  );
  await expect(
    page.getByRole("link", { name: /View selected work/i }),
  ).toHaveAttribute("href", "#selected-work");

  if (mobile) {
    await expect(visual).toHaveAttribute("data-pointer-state", "disabled");
    return;
  }
  if (!glassLive) return;

  // The pointer tilts the glass and shifts the avatar with it (same frame, so the lean holds).
  await expect(visual).toHaveAttribute("data-pointer-state", "idle");
  const heroBounds = await page.locator("[data-hero]").boundingBox();
  expect(heroBounds).not.toBeNull();
  if (heroBounds) {
    await page.mouse.move(
      heroBounds.x + heroBounds.width * 0.72,
      heroBounds.y + heroBounds.height * 0.44,
      { steps: 10 },
    );
  }
  await expect(visual).toHaveAttribute("data-pointer-state", "active");
  await expect
    .poll(() =>
      page
        .locator("[data-hero-avatar-parallax]")
        .evaluate((element) => getComputedStyle(element).transform),
    )
    .not.toBe("none");
  await page.locator("[data-hero]").dispatchEvent("pointerleave");
  await expect(visual).toHaveAttribute("data-pointer-state", "idle");
});

test("glass A holds its slot, lifts out on scroll and hands over to the work chapter", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.addInitScript(() => {
    const target = window as typeof window & { __cls?: number };
    target.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>) {
        if (!entry.hadRecentInput) target.__cls = (target.__cls ?? 0) + entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await waitForExperience(page);
  const hero = page.locator("[data-hero]");
  test.skip((await hero.getAttribute("data-hero-glass")) !== "live", "WebGL unavailable: the poster path is covered elsewhere");

  // The slot is reserved in the HTML, so nothing shifts while the glass loads.
  expect(await page.evaluate(() => (window as typeof window & { __cls?: number }).__cls ?? 0)).toBeLessThan(0.01);
  await expect(page.locator("[data-hero] canvas.hero-glass__canvas")).toHaveCount(1);

  const heroHeight = await hero.evaluate((element) => (element as HTMLElement).offsetHeight);
  const scrollTo = (top: number) =>
    page.evaluate((value) => {
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: value, immediate: true } }));
    }, top);

  await expect(page.locator(".work-chapter")).toHaveAttribute("data-mode", "engine", { timeout: 20_000 });
  // Lifted clear of the word: the A now flies above the page.
  await scrollTo(Math.round(heroHeight * 0.6));
  await expect(page.locator(".hero-glass-overlay canvas")).toHaveCount(1);
  await expect(page.locator("[data-hero] canvas")).toHaveCount(0);

  // Past the hand-over the chapter's own A has taken over; the hero's canvas is hidden.
  await scrollTo(Math.round(heroHeight * 1.5));
  await expect(page.locator(".hero-glass-overlay canvas")).toHaveCSS("visibility", "hidden");

  // Back at the top the A is in its slot again, beneath the avatar.
  await scrollTo(0);
  await expect(page.locator("[data-hero] canvas.hero-glass__canvas")).toHaveCount(1);
  await expect(page.locator("[data-hero] canvas.hero-glass__canvas")).toHaveCSS("visibility", "visible");
});

test("failed avatar media cannot trap the loader", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.route("**/*", async (route) => {
    if (route.request().url().includes("abdullah-lean.webp")) {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto("/");
  await waitForExperience(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /View selected work/i }),
  ).toBeVisible();
});
test("mobile keeps direct navigation, removes the cursor, and lists the work", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium");
  await page.goto("/?webgl-off#activity");
  await waitForExperience(page);
  await expect(page.locator("[data-target-cursor]")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/target-cursor-active/);
  await expect(page.locator('[data-scroll-nav="work"]')).toBeVisible();
  await expect(page.locator('[data-scroll-nav="services"]')).toBeVisible();
  await expect(page.locator('[data-scroll-nav="info"]')).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/i }).first()).toBeVisible();
  await expect(page.locator("#selected-work [data-flagship]")).toHaveCount(flagshipSlugs.length);
  await expect(page.locator("#activity .activity__profile")).toBeVisible();
});

test("reduced motion lays the flagships out as stills", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await waitForExperience(page);

  const flagships = page.locator("[data-flagships]");
  await expect(flagships).toHaveAttribute("data-motion", "reduce");
  await expect(flagships.locator(".flagships__stage")).not.toHaveCSS("position", "sticky");
  // Every scene is its own still composition, one after another in the flow.
  const boxes = [];
  for (const slug of flagshipSlugs) {
    const scene = page.locator(`[data-flagship="${slug}"]`);
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toBeVisible();
    await expect(scene.locator("img:visible").first()).toBeVisible();
    const box = await scene.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
    });
    boxes.push(box);
  }
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 1);
  // The index stays at the foot of the view over the flowing scenes, on its own opaque backing.
  const indexBackground = await page
    .locator("[data-chapter-index]")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  // rgb(...) is opaque; rgba(r, g, b, a) and color(srgb r g b / a) carry their alpha last.
  const alpha = indexBackground.startsWith("rgb(") ? 1 : Number(/[,/]\s*([\d.]+)\)$/.exec(indexBackground)?.[1]);
  expect(alpha, indexBackground).toBeGreaterThanOrEqual(0.9);
  // PRODWB is fully clear, and the archive rules are drawn.
  await expect(page.locator('[data-flagship="prodwb"] [data-session-dither]').first()).toBeHidden();
  for (const rule of await page.locator("[data-archive-rule]").all()) {
    await expect(rule).toHaveCSS("transform", "none");
  }
});

test("mobile flagship scenes fit without overflow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium");
  for (const [width, height] of [
    [390, 844],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/?webgl-off");
    await waitForExperience(page);
    for (const slug of flagshipSlugs) {
      await scrollToScene(page, slug, 0.5);
      const scene = page.locator(`[data-flagship="${slug}"]`);
      await expect(scene).toHaveAttribute("data-active", "true");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const copy of await scene.locator("[data-flagship-copy]").all()) {
        const box = await copy.boundingBox();
        expect(box, `${slug} copy at ${width}`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(-1);
        expect(box!.y).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
        expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
      }
      // The fixed media of a scene never runs into its copy (James' column scrolls under a fade by design).
      const media = scene.locator(".fs-phone, .fs-session__monitor, .fs-window__phone");
      if (await media.count()) {
        const m = (await media.first().boundingBox())!;
        const c = (await scene.locator("[data-flagship-copy]").first().boundingBox())!;
        const apart = c.y >= m.y + m.height - 1 || c.y + c.height <= m.y + 1;
        expect(apart, `${slug} media ${Math.round(m.y)}-${Math.round(m.y + m.height)} vs copy ${Math.round(c.y)} at ${width}`).toBe(true);
      }
    }
  }
});

test("supported viewport matrix has no horizontal overflow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  const viewports = [
    [320, 568],
    [375, 667],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ] as const;

  await page.goto("/?webgl-off");
  await waitForExperience(page);

  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(80);
    const heroGeometry = await page.evaluate(() => {
      const hero = document.querySelector<HTMLElement>("[data-hero]")!;
      const avatar = document.querySelector<HTMLElement>(".hero__avatar")!;
      const title = document.querySelector<HTMLElement>(".hero__title")!;
      const intro = document.querySelector<HTMLElement>(".hero__title-intro")!;
      const name = document.querySelector<HTMLElement>(".hero__title-name")!;
      const footer = document.querySelector<HTMLElement>(".hero__footer")!;
      const heroBounds = hero.getBoundingClientRect();
      const avatarBounds = avatar.getBoundingClientRect();
      const titleBounds = title.getBoundingClientRect();
      const introBounds = intro.getBoundingClientRect();
      const nameBounds = name.getBoundingClientRect();
      const footerBounds = footer.getBoundingClientRect();
      const intersectionArea = (a: DOMRect, b: DOMRect) =>
        Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
        Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      const rest = document.querySelector<HTMLElement>(".hero__name-rest")!.getBoundingClientRect();
      const restArea = Math.max(rest.width * rest.height, 1);
      return {
        avatarFooterOverlap: intersectionArea(avatarBounds, footerBounds),
        heroTop: heroBounds.top,
        heroBottom: heroBounds.bottom,
        heroHeight: heroBounds.height,
        avatarTop: avatarBounds.top,
        avatarBottom: avatarBounds.bottom,
        avatarCenter: avatarBounds.left + avatarBounds.width / 2,
        introWidth: introBounds.width,
        nameWidth: nameBounds.width,
        titleBottom: titleBounds.bottom,
        footerTop: footerBounds.top,
        avatarNameOverlapRatio: intersectionArea(avatarBounds, rest) / restArea,
        nameLeft: nameBounds.left,
        nameRight: nameBounds.right,
      };
    });
    // The whole name (glass A included) stays on screen at every size.
    expect(heroGeometry.nameLeft).toBeGreaterThanOrEqual(0);
    expect(heroGeometry.nameRight).toBeLessThanOrEqual(width);
    expect(heroGeometry.avatarFooterOverlap).toBe(0);
    expect(heroGeometry.avatarTop).toBeGreaterThanOrEqual(
      heroGeometry.heroTop - 1,
    );
    expect(heroGeometry.avatarBottom).toBeLessThanOrEqual(
      heroGeometry.heroBottom + 1,
    );
    expect(heroGeometry.titleBottom).toBeLessThan(heroGeometry.footerTop);
    expect(heroGeometry.nameWidth).toBeGreaterThan(
      heroGeometry.introWidth * 1.8,
    );
    expect(heroGeometry.avatarNameOverlapRatio).toBeLessThanOrEqual(0.04);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
      .toBe(true);
    await expect
      .poll(() => page.locator(".site-header").evaluate((header) => header.getBoundingClientRect().right <= window.innerWidth + 1))
      .toBe(true);
  }
});

test("modified same-page clicks preserve the browser's new-tab behavior", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  const popupPromise = page.context().waitForEvent("page");
  await page.locator('[data-scroll-nav="work"]').click({ modifiers: ["Control"] });
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded");
  await expect(page).not.toHaveURL(/#selected-work$/);
  await expect(popup).toHaveURL(/#selected-work$/);
  await popup.close();
});

test("runtime stays stable through resize and section stress", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  test.setTimeout(100_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/?webgl-off#activity");
  await waitForExperience(page);
  await page.setViewportSize({ width: 1280, height: 720 });

  for (let index = 0; index < 60; index += 1) {
    const direction = Math.floor(index / 6) % 2 === 0 ? 360 : -360;
    await page.mouse.wheel(0, direction);
    await page.waitForTimeout(500);
  }

  const transforms = await page.locator(".activity__line, .activity__stat").evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).transform),
  );
  expect(transforms.join(" ")).not.toContain("NaN");
  await expect(page.locator("#activity")).toBeAttached();
  expect(errors).toEqual([]);
});
