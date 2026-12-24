// Builds the hero's leaning avatar: trims the transparent PNG, bakes a soft violet rim light
// on the side that faces the glass A (left), and writes a high-quality WebP.
// Baking the light keeps it free at runtime: no CSS filter on a moving layer.
//
// Usage: node scripts/prepare-hero-lean.mjs [source.png]
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(process.argv[2] ?? resolve(root, "public/media/hero/Anime Designer with Laptop and Stylus.png"));
const output = resolve(root, "public/media/hero/abdullah-lean.webp");

const PAD = 8;
const RIM = [0xb4, 0x5c, 0xff]; // violet rim, a touch lighter than the #A020FF accent
const WASH = [0xa0, 0x20, 0xff];

const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const alphaAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : data[(y * W + x) * 4 + 3]);
// "Is there background here?" The source has slightly translucent dark areas (the laptop),
// so only near-transparent pixels count, otherwise the rim would streak across them.
const clearAt = (x, y) => Math.min(1, Math.max(0, (110 - alphaAt(x, y)) / 90));

// ---- Retouch: remove the stray hand gripping a stylus (an artefact of the source art) ----
// Coordinates are source pixels, planned on a 4x zoom (d() maps zoom px back). The stylus and the
// hand sit over the sleeve, the chest and the top of the resting forearm. The forearm outline and
// the shoulder outline are found in the image itself, everything above the shoulder becomes
// background, everything between the two outlines becomes jersey (diffused from the surrounding
// yellow only), and the shoulder outline is redrawn across the gap.
{
  const d = ([x, y]) => [130 + x / 4, 280 + y / 4];
  const hand = [[120, 470], [160, 418], [205, 370], [250, 346], [330, 340], [432, 350], [484, 388], [514, 520], [524, 640], [514, 745], [380, 765], [100, 520]].map(d);
  const penA = d([70, 62]);
  const penB = d([590, 708]);
  const PEN_R = 9;
  const forearmGuess = [[0, 440], [140, 482], [300, 515], [390, 585], [430, 660], [470, 780]].map(d);
  const lum = (k) => data[k * 4] * 0.3 + data[k * 4 + 1] * 0.59 + data[k * 4 + 2] * 0.11;
  const inPoly = (poly, x, y) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const segDist = (x, y, [ax, ay], [bx, by]) => {
    const vx = bx - ax, vy = by - ay;
    const s = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(x - (ax + vx * s), y - (ay + vy * s));
  };
  const along = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return Infinity;
  };
  const X0 = 140, X1 = 288, Y0 = 285, Y1 = 475;

  // Forearm outline: the darkest pixel near the planned line, per column, median-smoothed.
  const forearmRaw = new Map();
  for (let x = 130; x <= 247; x++) {
    const g = Math.round(along(forearmGuess, x));
    let best = g, bestL = Infinity;
    for (let y = g - 6; y <= g + 6; y++) {
      const k = y * W + x;
      if (data[k * 4 + 3] > 200 && lum(k) < bestL) { bestL = lum(k); best = y; }
    }
    forearmRaw.set(x, best);
  }
  const forearmY = (x) => {
    if (x < 130) return Infinity;
    if (x > 247) return Infinity;
    const v = [];
    for (let i = -2; i <= 2; i++) if (forearmRaw.has(x + i)) v.push(forearmRaw.get(x + i));
    v.sort((p, q) => p - q);
    return v[v.length >> 1];
  };

  // Shoulder outline: first opaque row per column, interpolated across the stylus.
  const penAt = (x, y) => segDist(x, y, penA, penB) <= PEN_R + 3;
  const shoulderRaw = [];
  for (let x = X0 - 10; x <= X1; x++) {
    let y = Y0 - 20;
    while (y < Y1 && data[(y * W + x) * 4 + 3] < 128) y++;
    if (y < 360 && !penAt(x, y) && !penAt(x, y - 4)) shoulderRaw.push([x, y]);
  }
  const shoulderY = (x) => along(shoulderRaw, x);

  const mask = new Uint8Array(W * H);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    if (!(inPoly(hand, x, y) || segDist(x, y, penA, penB) <= PEN_R)) continue;
    if (y > forearmY(x) - 1) continue; // the forearm (and its outline) stays
    mask[y * W + x] = 1;
  }
  // Dilate by two pixels to swallow anti-aliased outline remnants, never into the forearm.
  for (let pass = 0; pass < 2; pass++) {
    const grow = [];
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const k = y * W + x;
      if (mask[k] || y > forearmY(x) - 1) continue;
      if (mask[k - 1] || mask[k + 1] || mask[k - W] || mask[k + W]) grow.push(k);
    }
    for (const k of grow) mask[k] = 1;
  }

  const isYellow = (k) => {
    const i = k * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    return data[i + 3] > 220 && r > 165 && g > 115 && b < 110 && r - b > 100;
  };
  const val = new Float32Array(W * H * 3);
  const known = new Uint8Array(W * H);
  for (let y = Y0 - 8; y <= Y1 + 8; y++) for (let x = X0 - 8; x <= X1 + 8; x++) {
    const k = y * W + x;
    if (!mask[k] && isYellow(k)) {
      known[k] = 1;
      for (let c = 0; c < 3; c++) val[k * 3 + c] = data[k * 4 + c];
    }
  }
  const filled = new Uint8Array(W * H);
  for (let pass = 0; pass < 1500; pass++) {
    let delta = 0;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const k = y * W + x;
      if (!mask[k]) continue;
      let n = 0, r = 0, g = 0, b = 0;
      for (const o of [k - 1, k + 1, k - W, k + W]) {
        if (known[o] || filled[o]) { n++; r += val[o * 3]; g += val[o * 3 + 1]; b += val[o * 3 + 2]; }
      }
      if (!n) continue;
      delta += Math.abs(r / n - val[k * 3]);
      val[k * 3] = r / n; val[k * 3 + 1] = g / n; val[k * 3 + 2] = b / n;
      filled[k] = 1;
    }
    if (pass > 80 && delta < 1) break;
  }

  // Outline colour: sample the shoulder outline away from the stylus.
  const ink = [0, 0, 0];
  {
    let n = 0;
    for (const [x, y] of shoulderRaw) {
      if (Math.abs(x - 175) > 40) continue;
      const k = (y + 1) * W + x;
      for (let c = 0; c < 3; c++) ink[c] += data[k * 4 + c];
      n++;
    }
    for (let c = 0; c < 3; c++) ink[c] = Math.round(ink[c] / Math.max(1, n));
  }

  for (let y = Y0 - 20; y <= Y1; y++) for (let x = X0 - 10; x <= X1; x++) {
    const k = y * W + x, i = k * 4;
    const sy = shoulderY(x);
    const nearPen = segDist(x, y, penA, penB) <= PEN_R + 4;
    if (y < sy - 0.5 && (mask[k] || nearPen)) {
      data[i + 3] = 0; // above the shoulder: background
      continue;
    }
    if (!mask[k]) continue;
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(val[k * 3 + c]);
    data[i + 3] = 255;
    // Shoulder outline across the gap: ~2px of ink, anti-aliased, just inside the edge.
    const dd = y - sy;
    const a = dd < -0.5 ? 0 : Math.max(0, Math.min(1, 2.6 - dd));
    if (a > 0) for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * (1 - a) + ink[c] * a);
  }
  // Soften the new shoulder edge's alpha a touch, as the rest of the outline is anti-aliased.
  for (let x = X0 - 10; x <= X1; x++) {
    const sy = shoulderY(x);
    const y = Math.floor(sy);
    const k = y * W + x;
    if (mask[k] || segDist(x, y, penA, penB) <= PEN_R + 4) {
      const f = 1 - (sy - y);
      if (data[k * 4 + 3] === 0) { for (let c = 0; c < 3; c++) data[k * 4 + c] = ink[c]; data[k * 4 + 3] = Math.round(255 * Math.max(0, f - 0.5) * 2); }
    }
  }

  if (process.env.RETOUCH_DEBUG) {
    await sharp(Buffer.from(data), { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: 110, top: 260, width: 200, height: 240 })
      .flatten({ background: "#f5f1f3" }).resize({ width: 800, kernel: "nearest" }).png()
      .toFile(process.env.RETOUCH_DEBUG);
  }
}

// Opaque bounds.
let left = W, top = H, right = -1, bottom = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (alphaAt(x, y) > 8) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
}

// Left-facing edge band: opaque pixels whose neighbour a few pixels to the left is transparent,
// plus a softer band from the upper-left (light falls from the glass A, above and to the left).
const band = Buffer.alloc(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const a = alphaAt(x, y) / 255;
  if (!a) continue;
  const l = clearAt(x - 7, y);
  const ul = clearAt(x - 5, y - 5);
  band[y * W + x] = Math.round(255 * a * Math.min(1, Math.max(l, ul * 0.6)));
}
const rim = await sharp(band, { raw: { width: W, height: H, channels: 1 } }).blur(3.2).extractChannel(0).raw().toBuffer();
if (rim.length !== W * H) throw new Error(`rim map has ${rim.length / (W * H)} channels`);

const out = Buffer.from(data);
const spanX = right - left;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4;
  const a = data[i + 3] / 255;
  if (!a) continue;
  const r = (rim[y * W + x] / 255) * a * 0.8;
  // Reflected colour: a faint violet wash over the half nearest the glass, fading to the right.
  const w = Math.max(0, 1 - (x - left) / (spanX * 0.55)) * 0.1;
  for (let c = 0; c < 3; c++) {
    let v = data[i + c] / 255;
    v = v + (WASH[c] / 255 - v) * w;
    v = 1 - (1 - v) * (1 - (RIM[c] / 255) * r); // screen
    out[i + c] = Math.round(Math.min(1, v) * 255);
  }
}

const crop = {
  left: Math.max(0, left - PAD),
  top: Math.max(0, top - PAD),
  width: Math.min(W, right + PAD + 1) - Math.max(0, left - PAD),
  height: Math.min(H, bottom + PAD + 1) - Math.max(0, top - PAD),
};
const buf = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
  .extract(crop)
  .webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: true })
  .toBuffer();
await mkdir(dirname(output), { recursive: true });
await writeFile(output, buf);
console.log(JSON.stringify({ output, width: crop.width, height: crop.height, bytes: buf.length }));
