import { chromium } from "playwright";
import sharp from "sharp";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";

const projects = [
  {
    slug: "james-robbins",
    url: "https://jamescdrobbins.com/",
    filename: "james-robbins-work.webp",
    waitAfterLoad: 8_000,
    scrollTarget: 0.16,
  },
  {
    slug: "prodwb",
    url: "https://prodwb.vercel.app/",
    filename: "prodwb-hero.webp",
    waitAfterLoad: 15_000,
    width: 1902,
    height: 872,
  },
  {
    slug: "liberty-landscapes",
    url: "https://liberty-mockup.vercel.app/",
    filename: "liberty-landscapes-hero.webp",
    waitAfterLoad: 12_000,
  },
  {
    slug: "irish-house",
    url: "https://irish-no-refest.vercel.app/",
    filename: "irish-house-hero.webp",
    waitAfterLoad: 7_000,
  },
  {
    slug: "mccann-window",
    url: "https://mobile-mockup-orpin.vercel.app/",
    filename: "mccann-window-hero.webp",
    waitAfterLoad: 6_000,
  },
];

const requestedSlugs = new Set(process.argv.slice(2));
const captureProjects = requestedSlugs.size
  ? projects.filter((project) => requestedSlugs.has(project.slug))
  : projects;

if (
  requestedSlugs.size &&
  new Set(captureProjects.map((project) => project.slug)).size !== requestedSlugs.size
) {
  throw new Error("One or more requested project slugs are not configured.");
}

const root = process.cwd();
const temporaryDirectory = path.join(root, ".next", "new-project-captures");
await mkdir(temporaryDirectory, { recursive: true });

const browser = await chromium.launch();
const results = [];

for (const project of captureProjects) {
  const outputDirectory = path.join(root, "public", "media", project.slug);
  await mkdir(outputDirectory, { recursive: true });

  const page = await browser.newPage({
    viewport: {
      width: project.width ?? 1600,
      height: project.height ?? 1000,
    },
    deviceScaleFactor: 1,
    colorScheme: "light",
  });

  await page.goto(project.url, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(project.waitAfterLoad);
  if (project.scrollTarget) {
    // Step down so scroll-triggered sections render before capture.
    await page.evaluate(async (fraction) => {
      const target = (document.documentElement.scrollHeight - window.innerHeight) * fraction;
      for (let y = 0; y <= target; y += 300) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      window.scrollTo({ top: target, behavior: "instant" });
    }, project.scrollTarget);
    await page.waitForTimeout(6_000);
  }

  const pngPath = path.join(temporaryDirectory, project.filename.replace(/\.webp$/, ".png"));
  const outputPath = path.join(outputDirectory, project.filename);
  await page.screenshot({ path: pngPath });
  await sharp(pngPath)
    .resize(project.width ?? 1600, project.height ?? 1000, { fit: "cover" })
    .webp({ quality: 84, effort: 5 })
    .toFile(outputPath);

  results.push({
    file: path.relative(root, outputPath),
    source: page.url(),
    bytes: (await stat(outputPath)).size,
  });
  await page.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));
