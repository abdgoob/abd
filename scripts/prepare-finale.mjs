// Tints the site's own glass A (public/media/hero/glass-a.webp) for the store demo's finishes.
//   node scripts/prepare-finale.mjs
import sharp from "sharp";

const source = "public/media/hero/glass-a.webp";
const out = (name) => `public/media/finale/glass-a-${name}.webp`;
const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

/** Maps the glass's light and shade onto a ramp, keeping some of its own colour for the dispersion. */
async function tint(name, stops, keep) {
  const px = Buffer.from(data);
  for (let i = 0; i < px.length; i += 4) {
    const l = Math.min(1, (px[i] * 0.35 + px[i + 1] * 0.45 + px[i + 2] * 0.2) / 215);
    const x = l * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(x));
    for (let c = 0; c < 3; c++) {
      const v = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * (x - k);
      px[i + c] = Math.round(v * (1 - keep) + px[i + c] * keep);
    }
  }
  await sharp(px, { raw: info }).webp({ quality: 88, alphaQuality: 92 }).toFile(out(name));
}

await tint("bronze", [[30, 20, 10], [104, 78, 44], [178, 143, 92], [246, 226, 190], [255, 252, 244]], 0.08);
await tint("smoke", [[10, 10, 12], [48, 47, 52], [108, 106, 114], [196, 194, 202], [255, 255, 255]], 0.12);
