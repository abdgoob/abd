// Renders the still poster of the hero's glass A from the live shader, for browsers without
// WebGL, reduced motion and Save-Data. Needs the dev server (the snapshot hook is dev-only).
//
// Usage: npm run dev, then: node scripts/render-glass-poster.mjs [http://localhost:3000/]
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = process.argv[2] ?? "http://localhost:3000/";
const output = resolve(root, "public/media/hero/glass-a.webp");
const BLEED = 0.18; // must match .hero__glass-poster { inset: -18% }

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.body.dataset.experienceReady === "true", null, { timeout: 60_000 });
  await page.waitForFunction(() => typeof window.__heroGlassPoster === "function", null, { timeout: 30_000 });
  const dataUrl = await page.evaluate((bleed) => window.__heroGlassPoster(bleed), BLEED);
  if (!dataUrl?.startsWith("data:image/png")) throw new Error("No snapshot returned.");
  const png = Buffer.from(dataUrl.split(",")[1], "base64");
  const webp = await sharp(png).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer();
  await writeFile(output, webp);
  const meta = await sharp(webp).metadata();
  console.log(JSON.stringify({ output, width: meta.width, height: meta.height, bytes: webp.length }));
} finally {
  await browser.close();
}
