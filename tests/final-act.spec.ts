import { expect, test, type Page } from "@playwright/test";

const chapters = ["services", "process", "about", "contact"] as const;

async function open(page: Page, hash = "") {
  await page.goto(`/?webgl-off${hash}`);
  await expect(page.locator(".page-loader")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("body")).toHaveAttribute("data-experience-ready", "true");
}

/** `vh` of scroll into a chapter: 0 is the moment it pins. */
async function scrollInto(page: Page, id: string, vh: number) {
  await page.evaluate(
    ([id, vh]) => {
      const top = document.getElementById(id)!.getBoundingClientRect().top + window.scrollY;
      const stage = document.querySelector<HTMLElement>(`#${id} [data-stage]`)!.offsetHeight;
      window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: Math.round(top + (stage * vh) / 100), immediate: true } }));
    },
    [id, vh] as const,
  );
}

const tone = (page: Page) => page.evaluate(() => document.documentElement.dataset.finaleTone ?? null);

test("services: scrolling and the index both turn the capabilities", async ({ page }) => {
  await open(page);
  const buttons = page.locator("[data-service-item] button");
  await expect(buttons).toHaveText([/E-commerce/i, /AI-powered websites/i, /Business websites/i, /Landing pages/i, /Custom web experiences/i]);

  await scrollInto(page, "services", 78 + 52 * 1.5);
  await expect(buttons.nth(1)).toHaveAttribute("aria-current", "true");
  await expect(page.locator("#services [data-detail][data-on] h3")).toHaveText(/AI-powered websites/i);

  await buttons.nth(3).click();
  await expect(buttons.nth(3)).toHaveAttribute("aria-current", "true");
  await expect(page.locator("#services [data-detail][data-on] a")).toBeVisible();
  await expect(page.locator("#services [data-layer]:not([inert])")).toHaveAttribute("aria-label", /Landing pages/i);
});

test("services: every concept demo answers to its controls", async ({ page }) => {
  await open(page);
  await scrollInto(page, "services", 78 + 52 * 0.5);
  const shop = page.locator(".demo-shop");
  await shop.getByRole("button", { name: "Bronze" }).click();
  await expect(shop.locator(".demo-shop__finish")).toHaveText("Bronze finish");
  await shop.getByRole("button", { name: "Add to bag" }).click();
  await expect(shop).toContainText("Bag 1");

  await scrollInto(page, "services", 78 + 52 * 1.5);
  const ask = page.locator(".demo-ask");
  const before = await ask.locator("[data-answer] strong").first().textContent();
  await ask.getByRole("button", { name: "Clinic" }).click();
  await expect(ask.getByRole("button", { name: "Clinic" })).toHaveAttribute("aria-pressed", "true");
  await expect(ask.locator("[data-answer] strong").first()).not.toHaveText(before!);

  await scrollInto(page, "services", 78 + 52 * 2.5);
  const fit = page.locator(".demo-fit");
  await fit.getByRole("slider").fill("100");
  const phone = Number.parseInt((await fit.locator("output").textContent())!);
  await fit.getByRole("slider").fill("0");
  expect(phone).toBeLessThan(500);
  await expect(fit.locator("output")).toHaveText("1440 px");

  await scrollInto(page, "services", 78 + 52 * 3.5);
  const land = page.locator(".demo-land");
  await land.getByRole("button", { name: "Sign-ups" }).click();
  await expect(land.getByRole("button", { name: "Sign-ups" })).toHaveAttribute("aria-pressed", "true");
});

test("keyboard focus brings hidden parts of a chapter on stage", async ({ page }) => {
  await open(page);
  await scrollInto(page, "services", 0);
  await page.locator("[data-service-item] button").first().focus();
  await expect(page.locator("[data-service-item] button").first()).toBeFocused();
  await expect(page.locator("#services [data-engine]")).toHaveCSS("opacity", "1");

  await scrollInto(page, "about", 0);
  await page.locator("#about [data-action]").focus();
  await expect(page.locator("#about [data-action]")).toBeFocused();
  await expect(page.locator("#about [data-action]")).toHaveCSS("opacity", "1");
});

test("process builds one page through its four stages", async ({ page }) => {
  await open(page);
  for (const [vh, stage] of [[25, "Understand"], [78, "Build & show"], [130, "Refine"], [182, "Launch"]] as const) {
    await scrollInto(page, "process", vh);
    await expect(page.locator("[data-process-item][data-on] h3")).toHaveText(new RegExp(`${stage}$`));
  }
});

test("the header follows the final act and is handed back above it", async ({ page }) => {
  await open(page);
  await scrollInto(page, "services", 100);
  await expect.poll(() => tone(page)).toBe("dark");
  await expect(page.locator("[data-site-header]")).toHaveCSS("backdrop-filter", "none");
  await scrollInto(page, "process", 100);
  await expect.poll(() => tone(page)).toBe("paper");
  await scrollInto(page, "about", 60);
  await expect.poll(() => tone(page)).toBe("lilac");
  await scrollInto(page, "contact", 120);
  await expect.poll(() => tone(page)).toBe("night");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: 0, immediate: true } })));
  await expect.poll(() => tone(page)).toBeNull();
});

test("contact: both ways to get in touch stay visible from the first pinned frame", async ({ page }) => {
  await open(page);
  for (const vh of [0, 40, 80, 130]) {
    await scrollInto(page, "contact", vh);
    for (const action of ["calendly", "whatsapp"]) {
      const link = page.locator(`#contact [data-contact-action="${action}"]`);
      await expect(link).toBeInViewport({ ratio: 1 });
      const opacity = await link.evaluate((el) => {
        let o = 1;
        for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
        return o;
      });
      expect(opacity).toBe(1);
    }
  }
});

test("footer returns to the top and moves focus with it", async ({ page }) => {
  await open(page, "#contact");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("portfolio:scroll-to", { detail: { top: document.documentElement.scrollHeight, immediate: true } })));
  const footer = page.locator(".fa-footer");
  await expect(footer).toContainText(`© ${new Date().getFullYear()}`);
  await expect(footer.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/abdgoob");
  await footer.getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page).toHaveURL(/#home$/);
  await expect(page.locator(".fa-veil")).toBeHidden();
  await expect(page.locator("[data-site-header] a").first()).toBeFocused();
});

test("reduced motion unpins the final act and clips nothing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const id of chapters) {
    const box = await page.locator(`#${id}`).evaluate((el: HTMLElement) => {
      const stage = el.querySelector<HTMLElement>("[data-stage]")!;
      const bottom = stage.getBoundingClientRect().bottom;
      const links = Array.from(el.querySelectorAll<HTMLElement>("a, button")).filter((a) => getComputedStyle(a).visibility === "visible");
      return {
        slack: el.offsetHeight - stage.offsetHeight,
        position: getComputedStyle(stage).position,
        over: Math.max(...links.map((a) => a.getBoundingClientRect().bottom - bottom)),
        count: links.length,
      };
    });
    expect(box.position, id).toBe("relative");
    expect(box.slack, id).toBeLessThanOrEqual(1);
    expect(box.count, id).toBeGreaterThan(0);
    expect(box.over, id).toBeLessThanOrEqual(0);
  }
  await page.locator("[data-service-item] button").nth(2).click();
  await expect(page.locator("#services [data-detail][data-on] h3")).toHaveText(/Business websites/i);
});

test("the final act fits every width", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await open(page);
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1280, 640], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const id of chapters) {
      await scrollInto(page, id, 100);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${id} at ${width}`).toBe(width);
    }
  }
});

test("the footer year follows the visitor's clock, not the build", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2031-03-01T12:00:00Z"));
  await page.goto("/?webgl-off");
  await expect(page.locator(".fa-footer__year")).toHaveText("© 2031 Abdullah");
});

test("about and contact arrive over a section that is still standing", async ({ page }) => {
  await open(page);
  for (const [under, over] of [["process", "about"], ["about", "contact"]]) {
    await scrollInto(page, over, -50);
    const tops = await page.evaluate(([u, o]) => [u, o].map((id) => document.querySelector(`#${id} [data-stage]`)!.getBoundingClientRect().top / innerHeight), [under, over]);
    expect(Math.abs(tops[0]), `${under} holds`).toBeLessThan(0.01);
    expect(tops[1], `${over} is halfway up`).toBeCloseTo(0.5, 1);
    await expect(page.locator(`#${over} [data-edge]`)).toBeVisible();
    await scrollInto(page, over, 0);
    await expect(page.locator(`#${over} [data-stage]`)).toHaveCSS("clip-path", "none");
  }
});

test("the finished page keeps the hero's composition in any window", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium");
  await open(page);
  for (const [width, height] of [[1876, 775], [1440, 900], [1280, 640], [2560, 1080]]) {
    await page.setViewportSize({ width, height });
    await scrollInto(page, "process", 190);
    await expect(page.locator("[data-status]")).toHaveText("Live");
    await page.waitForTimeout(500);
    const box = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(`#process ${s}`)!.getBoundingClientRect();
      const [board, name, figure, glass, phone] = ["[data-page]", "[data-name]", '[data-part="figure"]', "[data-glass-a]", "[data-phone]"].map(r);
      const letters = document.createRange();
      letters.selectNodeContents(document.querySelector("#process [data-name]")!.lastChild!);
      return { off: Math.abs((name.left + name.right) / 2 - (board.left + board.right) / 2) / board.width, figure: (figure.left + figure.right) / 2, glassMiddle: (glass.left + glass.right) / 2, b: letters.getBoundingClientRect().left, nameRight: name.right, phoneLeft: phone.left, feet: figure.bottom < board.bottom };
    });
    expect(box.off, `${width}: centred`).toBeLessThan(0.02);
    expect(box.figure, `${width}: beside the A`).toBeGreaterThan(box.glassMiddle);
    expect(box.figure, `${width}: before the B`).toBeLessThan(box.b);
    expect(box.nameRight, `${width}: clear of the phone`).toBeLessThan(box.phoneLeft);
    expect(box.feet).toBe(true);
  }
});

test("the typeface loads and every big line fits its window", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium");
  await open(page);
  expect(await page.evaluate(() => [getComputedStyle(document.body).fontFamily, document.fonts.check("700 40px Archivo")])).toEqual([expect.stringMatching(/^"?Archivo/), true]);
  for (const [width, height] of [[390, 844], [768, 1024], [1440, 900], [1876, 850]]) {
    await page.setViewportSize({ width, height });
    for (const [id, vh, line] of [["services", 36, "[data-ink] [data-line]"], ["about", 6, "[data-line]"], ["contact", 95, "[data-base] [data-line]"]] as const) {
      await scrollInto(page, id, vh);
      await page.waitForTimeout(500);
      const right = await page.locator(`#${id} ${line}`).evaluateAll((els) =>
        Math.max(...els.map((el) => {
          const text = document.createRange();
          text.selectNodeContents(el);
          // The Services lines are cut by their own mask, the others by the window.
          const mask = el.closest(".fa-services__line");
          return text.getBoundingClientRect().right - (mask ? mask.getBoundingClientRect().right : innerWidth);
        })),
      );
      expect(right, `${id} at ${width}`).toBeLessThanOrEqual(1);
    }
  }
});

test("a slow font never moves the name or the loader", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name === "desktop-webkit", "measures the stand-in face, the same in every engine");
  const widths = async (target: typeof page) => {
    await target.goto("/?webgl-off", { waitUntil: "domcontentloaded" });
    await target.evaluate(() => document.fonts.ready);
    return target.evaluate(() =>
      [".hero__title-name", ".page-loader__number"].map((selector) => {
        const style = getComputedStyle(document.querySelector(selector)!);
        const probe = document.createElement("span");
        probe.textContent = selector.includes("name") ? "BDULLAH" : "100";
        probe.style.cssText = `position:absolute;white-space:nowrap;font-family:${style.fontFamily};font-weight:${style.fontWeight};font-stretch:${style.fontStretch};font-variant-numeric:${style.fontVariantNumeric};font-size:200px;letter-spacing:0`;
        document.body.append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        return width;
      }),
    );
  };
  const loaded = await widths(page);
  const slow = await context.newPage();
  await slow.route(/\.woff2/, (route) => route.abort());
  const standIn = await widths(slow);
  loaded.forEach((width, i) => expect(Math.abs(standIn[i] / width - 1), `text ${i}`).toBeLessThan(0.02));
});
