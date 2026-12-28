// Turns the site's own glass A (public/media/hero/glass-a.webp) into the store demo's other finishes.
//   node scripts/prepare-finale.mjs
import sharp from "sharp";

const source = "public/media/hero/glass-a.webp";
const finishes = { ice: -68, rose: 68 };

// The hue moves, the light does not: every finish keeps the glass's own facets and dispersion.
for (const [name, hue] of Object.entries(finishes))
  await sharp(source).modulate({ hue: (hue + 360) % 360, saturation: 1.05 }).webp({ quality: 88, alphaQuality: 92 }).toFile(`public/media/finale/glass-a-${name}.webp`);
