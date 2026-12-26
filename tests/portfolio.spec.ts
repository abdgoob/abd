import { expect, test, type Locator, type Page } from "@playwright/test";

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

const whatsappUrl = "https://wa.me/923342239574";
const calendlyUrl = "https://calendly.com/availabdullah/30min";

async function waitForExperience(page: Page) {
  await expect(page.locator(".page-loader")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("body")).toHaveAttribute("data-experience-ready", "true");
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

  // Without WebGL the chapter still lists every project, in order, on the homepage.
  const rows = page.locator("#selected-work [data-work-item]");
  await expect(rows).toHaveCount(projectSlugs.length);
  expect(await rows.evaluateAll((items) => items.map((item) => item.getAttribute("data-work-item")))).toEqual(projectSlugs);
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
  expect(geometry.actionOpacities[0]).toBeGreaterThan(geometry.actionOpacities[1]);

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

test("work chapter falls back to a static intro without WebGL", async ({ page }) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  const chapter = page.locator("#selected-work");
  await expect(chapter).toHaveAttribute("data-mode", "static");
  await expect(chapter.locator(".psx")).toHaveCount(0);
  await expect(chapter.locator("[data-work-item]")).toHaveCount(projectSlugs.length);
  await expect(chapter.locator('a[href="#activity"]')).toBeVisible();
  await chapter.locator('a[href="#activity"]').click();
  await expect(page).toHaveURL(/#activity$/);
  await expectSectionInViewport(page, "#activity");
});

test("GitHub activity is a scroll-driven skyline of the real contribution year", async ({ page }, testInfo) => {
  await page.goto("/?webgl-off");
  await waitForExperience(page);

  const section = page.locator("#activity");
  await expect(section.getByRole("heading", { level: 2 })).toBeAttached();
  const profile = section.locator(".activity__profile");
  await expectExternal(profile, "https://github.com/abdgoob");
  const state = await section.getAttribute("data-activity-state");
  test.skip(state !== "ready", "GitHub's calendar could not be read when the page was built");

  // A pinned stage: the section is several viewports of scroll with a sticky stage inside.
  const span = await section.evaluate((element) => (element as HTMLElement).offsetHeight / window.innerHeight);
  expect(span).toBeGreaterThan(testInfo.project.name === "mobile-chromium" ? 2 : 2.5);
  await expect(section.locator(".activity__stage")).toHaveCSS("position", "sticky");
  await expect(section.locator("canvas")).toHaveAttribute("role", "img");

  const scrollTo = (fraction: number) =>
    section.evaluate((element, at) => {
      const travel = (element as HTMLElement).offsetHeight - window.innerHeight;
      window.dispatchEvent(
        new CustomEvent("portfolio:scroll-to", {
          detail: { top: element.getBoundingClientRect().top + window.scrollY + travel * at, immediate: true },
        }),
      );
    }, fraction);

  // The start of the scroll: nothing counted or written yet.
  await scrollTo(0);
  await expect.poll(() => section.locator("[data-activity-stat]").first().evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.05);

  // The end: every stat written and counted up to the value GitHub reports.
  await scrollTo(1);
  const stats = section.locator("[data-activity-stat]");
  await expect(stats).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) {
    const stat = stats.nth(index);
    const target = await stat.getAttribute("data-activity-stat");
    await expect(stat.locator("[data-activity-value]")).toHaveText(Number(target).toLocaleString("en-US"));
    await expect.poll(() => stat.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.99);
  }
  // The headline total matches the canvas' accessible summary.
  const total = await section.locator("[data-activity-total]").textContent();
  await expect(section.locator("canvas")).toHaveAttribute("aria-label", new RegExp(`^${total} contributions? on GitHub`));
});

test("WebGL work chapter pins a carousel of every project when supported", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.goto("/");
  await waitForExperience(page);

  const chapter = page.locator("#selected-work");
  const mode = await chapter.getAttribute("data-mode");
  test.skip(mode !== "engine", "WebGL is unavailable in this browser");

  // Scroll into the carousel beat, where the project controls are shown.
  await chapter.evaluate((element) => {
    const span = (element as HTMLElement).offsetHeight - window.innerHeight;
    window.dispatchEvent(
      new CustomEvent("portfolio:scroll-to", {
        detail: {
          top: element.getBoundingClientRect().top + window.scrollY + span * 0.125,
          immediate: true,
        },
      }),
    );
  });
  await expect(chapter.locator(".psx")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  const heightInViewports = await chapter.evaluate(
    (element) => (element as HTMLElement).offsetHeight / window.innerHeight,
  );
  expect(heightInViewports).toBeGreaterThan(4);

  await expect(chapter.locator(".psx-count span").first()).toHaveText(/^01 \/ 08$/);
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(chapter.locator(".psx-count span").first()).toHaveText(/^02 \/ 08$/);
  await expect(page.locator("html")).toHaveAttribute("data-header-tone", "invert");

  // The statement sheet is a dark prism room: no wireframe triangle, the glass A refracting the
  // light, gradient lines written by a spectral edge, and the header stays light over it.
  const sheet = chapter.locator(".psx-sheet");
  await expect(sheet.locator(".psx-tri")).toHaveCount(0);
  await expect(sheet.locator(".psx-prism__glass img")).toHaveAttribute("loading", "lazy");
  await expect(sheet.locator(".psx-prism__spectrum i")).toHaveCount(6);
  for (const fraction of [0.5, 0.55, 0.6, 0.65, 0.7]) {
    await chapter.evaluate((element, at) => {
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

  // Every project stays listed, and the activity section is laid out in place, fully written.
  await expect(page.locator("#selected-work")).toHaveAttribute("data-mode", "static");
  await expect(page.locator("#selected-work [data-work-item]")).toHaveCount(projectSlugs.length);
  const activity = page.locator("#activity");
  await expect(activity.locator(".activity__stage")).not.toHaveCSS("position", "sticky");
  if ((await activity.getAttribute("data-activity-state")) === "ready") {
    for (const stat of await activity.locator("[data-activity-stat]").all()) {
      await expect(stat).toHaveCSS("opacity", "1");
    }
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
  await expect(page.locator("#selected-work [data-work-item]")).toHaveCount(projectSlugs.length);
  await expect(page.locator("#activity .activity__profile")).toBeVisible();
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
