// Captures the real screenshots used by the four flagship scenes in the work chapter.
//
//   node scripts/capture-flagships.mjs [--tall] [slug | slug/name ...]   (--tall: only the scroll previews)
//
// Read-only by construction: every request that is not a GET is aborted, so nothing can be
// submitted, ordered, paid for or changed on the live sites. McCann's planner is walked with
// sample choices and its contact step is captured empty; its submit is never pressed.
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const scrollToSelector = (selector, offset = 0) => async (page) => {
  await page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel);
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + off);
    },
    [selector, offset],
  );
};
/** Brings one frame of James' film and television gallery into view. */
const jamesFrame = (label) => async (page) => {
  await scrollToSelector("#film-television", 84)(page);
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: label }).click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2500);
};
const scrollToY = (y) => async (page) => page.evaluate((top) => window.scrollTo(0, top), y);

/** Steps through McCann's planner with sample choices. Never presses the final submit. */
async function mccannTo(page, step) {
  await page.getByRole("button", { name: "Start my free window plan" }).click();
  await page.waitForTimeout(1200);
  if (step === 1) {
    for (const label of ["Drafts", "More natural light", "Living room", "Kitchen"]) {
      await page.locator("button:visible", { hasText: label }).first().click();
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    return;
  }
  for (const label of ["Drafts", "More natural light", "Living room", "Kitchen", "4–6"]) {
    await page.locator("button:visible", { hasText: label }).first().click();
    await page.waitForTimeout(120);
  }
  await page.getByRole("button", { name: "Choose my preferences" }).click();
  await page.waitForTimeout(900);
  if (step === 2) {
    for (const label of ["Double-hung", "Fiberglass"]) {
      await page.locator("button:visible", { hasText: label }).first().click();
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    return;
  }
  await page.getByRole("button", { name: "Add my contact details" }).click();
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** Clears what stands between a visitor and the page, without accepting or sending anything. */
const READY = {
  // Dismisses the cookie banner with "Later" (nothing is accepted or stored server-side).
  crav: async (page) => {
    const later = page.getByRole("button", { name: /later/i }).first();
    if (await later.isVisible().catch(() => false)) await later.click();
  },
  // Skips the album intro, as a visitor can.
  prodwb: async (page) => {
    const skip = page.getByRole("button", { name: /skip intro/i }).first();
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await page.waitForTimeout(2500);
  },
};

const SITES = {
  "james-robbins": "https://jamescdrobbins.com/",
  crav: "https://www.cravburgers.shop/",
  prodwb: "https://prodwb.vercel.app/",
  "mccann-window": "https://mobile-mockup-orpin.vercel.app/",
};

/** Still screenshots: one viewport each. */
const SHOTS = [
  { slug: "james-robbins", name: "landing", device: "desktop", wait: 7000 },
  { slug: "james-robbins", name: "moment", device: "desktop", wait: 7000, prepare: jamesFrame("Show A moment in time") },
  { slug: "james-robbins", name: "fine-art", device: "desktop", wait: 7000, prepare: scrollToSelector("#fine-art") },
  { slug: "james-robbins", name: "about", device: "desktop", wait: 7000, prepare: scrollToSelector("#about") },
  { slug: "james-robbins", name: "mobile-landing", device: "mobile", wait: 7000 },
  { slug: "james-robbins", name: "mobile-fine-art", device: "mobile", wait: 7000, prepare: scrollToSelector("#fine-art") },

  { slug: "crav", name: "home", device: "desktop", wait: 6000 },
  { slug: "crav", name: "home-story", device: "desktop", wait: 6000, prepare: scrollToY(900) },
  { slug: "crav", name: "burgers", device: "desktop", wait: 6000, url: "https://www.cravburgers.shop/menu" },
  { slug: "crav", name: "spices", device: "desktop", wait: 6000, url: "https://www.cravburgers.shop/spices" },
  { slug: "crav", name: "mobile-home", device: "mobile", wait: 6000 },
  { slug: "crav", name: "mobile-menu", device: "mobile", wait: 6000, url: "https://www.cravburgers.shop/menu" },

  { slug: "prodwb", name: "landing", device: "desktop", wait: 15000, dither: true },
  // 1.25 screens into the pinned section: the second release, PINK EYES, sits level in the centre.
  { slug: "prodwb", name: "pink-eyes", device: "desktop", wait: 12000, prepare: scrollToSelector("#works", 1125), dither: true },
  { slug: "prodwb", name: "vault", device: "desktop", wait: 12000, prepare: scrollToSelector("#vault"), dither: true },
  { slug: "prodwb", name: "licensing", device: "desktop", wait: 12000, prepare: scrollToSelector("#licensing") },
  { slug: "prodwb", name: "mobile-hero", device: "mobile", wait: 15000 },

  { slug: "mccann-window", name: "desktop-home", device: "desktop", wait: 5000 },
  { slug: "mccann-window", name: "mobile-home", device: "mobile", wait: 5000 },
  { slug: "mccann-window", name: "step-1", device: "mobile", wait: 4000, prepare: (page) => mccannTo(page, 1) },
  { slug: "mccann-window", name: "step-2", device: "mobile", wait: 4000, prepare: (page) => mccannTo(page, 2) },
  { slug: "mccann-window", name: "step-3", device: "mobile", wait: 4000, prepare: (page) => mccannTo(page, 3) },
];

/** Tall previews: consecutive viewports while scrolling, stacked into one image. */
const TALL = [
  { slug: "james-robbins", name: "preview", device: "desktop", wait: 7000, screens: 5 },
  { slug: "crav", name: "preview", device: "mobile", wait: 6000, screens: 6 },
  { slug: "prodwb", name: "preview", device: "desktop", wait: 15000, screens: 5 },
  { slug: "mccann-window", name: "preview", device: "mobile", wait: 5000, screens: 3 },
];

const requested = new Set(process.argv.slice(2));
const onlyTall = requested.delete("--tall");
const want = (item) => !requested.size || requested.has(item.slug) || requested.has(`${item.slug}/${item.name}`);
const root = process.cwd();
const outDir = (slug) => path.join(root, "public", "media", slug);

/** 8×8 Bayer ordered dither into two tones, a nod to PRODWB's own DitherVeil. */
async function ditherTo(input, output, dark = [8, 7, 12], light = [244, 241, 234]) {
  const { data, info } = await sharp(input).greyscale().raw().toBuffer({ resolveWithObject: true });
  const B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const out = Buffer.alloc(info.width * info.height * 3);
  // Coarser cells read as a deliberate dither rather than noise once scaled down.
  const cell = 3;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      // A gamma lift keeps near-black areas solid instead of a field of stray dots.
      const v = Math.pow(data[y * info.width + x] / 255, 1.5);
      const t = (B[(Math.floor(y / cell) % 8) * 8 + (Math.floor(x / cell) % 8)] + 0.5) / 64;
      const c = v > t ? light : dark;
      const o = (y * info.width + x) * 3;
      out[o] = c[0];
      out[o + 1] = c[1];
      out[o + 2] = c[2];
    }
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 70 }).toFile(output);
}

const browser = await chromium.launch();
const blocked = [];
const written = [];

async function open(device, url) {
  const context = await browser.newContext(device === "mobile" ? MOBILE : DESKTOP);
  const page = await context.newPage();
  await page.route("**/*", (route) => {
    const request = route.request();
    if (request.method() === "GET") return route.continue();
    blocked.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });
  await page.goto(url, { waitUntil: "load", timeout: 60_000 });
  return { context, page };
}

for (const shot of onlyTall ? [] : SHOTS.filter(want)) {
  const { context, page } = await open(shot.device, shot.url ?? SITES[shot.slug]);
  await page.waitForTimeout(Math.min(shot.wait, 4000));
  await READY[shot.slug]?.(page);
  if (shot.prepare) await shot.prepare(page);
  await page.waitForTimeout(shot.wait > 4000 ? shot.wait - 4000 : 1500);
  // Late banners: clear once more right before the shot.
  await READY[shot.slug]?.(page);
  await page.waitForTimeout(600);
  const png = await page.screenshot();
  await mkdir(outDir(shot.slug), { recursive: true });
  const file = path.join(outDir(shot.slug), `${shot.slug}-${shot.name}.webp`);
  const width = shot.device === "mobile" ? 780 : 1600;
  await sharp(png).resize({ width }).webp({ quality: shot.device === "mobile" ? 80 : 78 }).toFile(file);
  written.push(file);
  if (shot.dither) {
    const resized = await sharp(png).resize({ width }).png().toBuffer();
    const dfile = path.join(outDir(shot.slug), `${shot.slug}-${shot.name}-dither.webp`);
    await ditherTo(resized, dfile);
    written.push(dfile);
  }
  await context.close();
}

for (const tall of TALL.filter(want)) {
  const { context, page } = await open(tall.device, SITES[tall.slug]);
  await page.waitForTimeout(tall.wait);
  await READY[tall.slug]?.(page);
  const vh = tall.device === "mobile" ? MOBILE.viewport.height : DESKTOP.viewport.height;
  const frames = [];
  for (let i = 0; i < tall.screens; i++) {
    await page.evaluate((top) => window.scrollTo(0, top), i * vh);
    await page.waitForTimeout(2200);
    if (i === 0) await READY[tall.slug]?.(page);
    frames.push(await page.screenshot());
    // Fixed and sticky chrome belongs to the first screen only; stacked, it would repeat on every one.
    if (i === 0)
      await page.evaluate(() => {
        for (const el of document.querySelectorAll("body *")) {
          const pos = getComputedStyle(el).position;
          if (pos === "fixed" || pos === "sticky") el.style.setProperty("visibility", "hidden", "important");
        }
      });
  }
  const width = tall.device === "mobile" ? 520 : 1000;
  const parts = await Promise.all(frames.map((f) => sharp(f).resize({ width }).png().toBuffer()));
  const meta = await sharp(parts[0]).metadata();
  const h = meta.height ?? 0;
  const file = path.join(outDir(tall.slug), `${tall.slug}-${tall.name}.webp`);
  await sharp({ create: { width, height: h * parts.length, channels: 3, background: "#000" } })
    .composite(parts.map((input, i) => ({ input, top: i * h, left: 0 })))
    .webp({ quality: 72 })
    .toFile(file);
  written.push(file);
  await context.close();
}

await browser.close();
for (const file of written) {
  const meta = await sharp(file).metadata();
  console.log(`${path.relative(root, file)}  ${meta.width}×${meta.height}`);
}
console.log("blocked:", blocked.length ? blocked : "[]");
