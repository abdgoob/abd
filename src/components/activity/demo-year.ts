import type { ContributionDay } from "./skyline-model";

/**
 * The activity skyline's dataset: a simulated year, drawn for its shape. It is illustrative and has
 * nothing to do with the owner's GitHub account; the section labels it so wherever it is shown.
 * The same seed always gives the same year, so the chart, headline and stats agree.
 */
const SEED = 144;
const DAY = 86400000;
/** A year that runs exactly January 1 to December 31 from its first grid column. */
const START = Date.UTC(2023, 0, 1);
export const DEMO_END = "2023-12-31";

/** mulberry32: a small, well-spread seeded generator. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function demoDays(seed = SEED): ContributionDay[] {
  const next = random(seed);
  // Districts: a busy core every few weeks, each with its own weight.
  const cores = Array.from({ length: 13 }, (_, i) => ({ week: 2 + i * 4.05 + (next() - 0.5) * 1.6, weight: 0.65 + next() * 0.7 }));
  // Parks: a few short stretches with nothing built.
  const parks = Array.from({ length: 5 }, (_, i) => ({ from: Math.floor(34 + i * 68 + next() * 26), days: 3 + Math.floor(next() * 3) }));

  return Array.from({ length: 365 }, (_, i) => {
    const date = new Date(START + i * DAY).toISOString().slice(0, 10);
    const week = i / 7;
    const weekday = i % 7;
    const weekend = weekday === 0 || weekday === 6;
    const heat = cores.reduce((sum, c) => sum + c.weight * Math.exp(-(((week - c.week) / 1.15) ** 2)), 0);
    // Always the same draws per day, so one day's outcome never shifts the rest of the year.
    const [built, height, tower] = [next(), next(), next()];
    if (parks.some((p) => i >= p.from && i < p.from + p.days)) return { date, count: 0 };
    if (built > (weekend ? 0.44 : 0.72) + heat * 0.18) return { date, count: 0 };
    let count = 1 + Math.floor(-Math.log(1 - height * 0.96) * (1.5 + heat * 2.9) * (weekend ? 0.7 : 1));
    if (!weekend && tower < 0.02 + heat * 0.055) count = 11 + Math.floor(height * 8);
    return { date, count };
  });
}
