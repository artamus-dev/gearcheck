export interface Reading {
  id: number;
  gearId: number;
  date: string;
  count: number;
}

const DAY = 86_400_000;
const MONTH = 30.44;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;

/** A shutter count only goes up, so a reading that breaks the order is a typing mistake. */
export function readingProblem(
  readings: Reading[],
  { date, count }: Pick<Reading, 'date' | 'count'>,
): string | null {
  const others = readings.filter((r) => r.date !== date);
  const wrong =
    others.find((r) => r.date < date && r.count > count) ??
    others.find((r) => r.date > date && r.count < count);
  if (!wrong) return null;
  const than = wrong.date < date ? 'lower' : 'higher';
  return `${count.toLocaleString('en')} is ${than} than the ${wrong.count.toLocaleString('en')} recorded for ${wrong.date}. Check the number and the date.`;
}

/** Shots a month between the first and last readings, or since the purchase when there is only one. */
export function shotsPerMonth(readings: Reading[], purchaseDate: string | null): number | null {
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted.at(-1);
  if (!last) return null;
  const starts = [sorted[0], purchaseDate ? { date: purchaseDate, count: 0 } : sorted[0]];
  // Two weeks is the least that says anything about a month.
  const start = starts.find((s) => daysBetween(s.date, last.date) >= 14);
  return start ? ((last.count - start.count) / daysBetween(start.date, last.date)) * MONTH : null;
}
