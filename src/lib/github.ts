export type ContributionDay = { date: string; count: number };

/** How often the page fetches the calendar again, in seconds (ISR). */
export const CONTRIBUTIONS_REVALIDATE = 60 * 60 * 6;

const DAY_CELL = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*\bid="([^"]+)"[^>]*>/g;
const DAY_CELL_ID_FIRST = /<td\b[^>]*\bid="([^"]+)"[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
const TOOLTIP = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g;
const COUNT = /^\s*([\d,]+)\s+contributions?\b/i;

/**
 * Reads GitHub's public contribution calendar (the same one on the profile page) into one
 * entry per day. Every day comes from the page itself: a day GitHub shows without a count is
 * a zero, and nothing is invented. Returns null when the page cannot be read, so the section
 * can say so instead of drawing an empty or made-up year.
 */
export function parseContributions(html: string): ContributionDay[] | null {
  const dates = new Map<string, string>();
  for (const m of html.matchAll(DAY_CELL)) dates.set(m[2], m[1]);
  if (!dates.size) for (const m of html.matchAll(DAY_CELL_ID_FIRST)) dates.set(m[1], m[2]);
  if (!dates.size) return null;

  const counts = new Map<string, number>();
  for (const m of html.matchAll(TOOLTIP)) {
    const date = dates.get(m[1]);
    if (!date) continue;
    const found = COUNT.exec(m[2]);
    counts.set(date, found ? Number(found[1].replace(/,/g, "")) : 0);
  }

  return [...dates.values()]
    .sort()
    .map((date) => ({ date, count: counts.get(date) ?? 0 }));
}

export async function getContributions(user: string): Promise<ContributionDay[] | null> {
  try {
    const response = await fetch(`https://github.com/users/${encodeURIComponent(user)}/contributions`, {
      headers: { accept: "text/html" },
      next: { revalidate: CONTRIBUTIONS_REVALIDATE },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    return parseContributions(await response.text());
  } catch {
    return null;
  }
}
