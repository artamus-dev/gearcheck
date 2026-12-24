import { CATEGORIES, categoryLabel, needsPlace } from './lists.js';
import type { Gear } from './schemas.js';

/** A spreadsheet runs text that starts like a formula, so that text gets a leading quote mark. */
const cell = (text: string) => `"${text.replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;

/** The overview's numbers as one table: a row per group, with its spending split by category. */
export function statsCsv(gear: Gear[], places: { id: number; name: string }[]): string {
  const total = (items: Gear[]) => items.reduce((n, g) => n + (g.priceCentavos ?? 0), 0);
  const pesos = (items: Gear[]) => (total(items) / 100).toFixed(2);
  const own = new Set(gear.map((g) => g.category).filter((c) => !CATEGORIES.has(c)));
  const categories = [...CATEGORIES.keys(), ...[...own].sort()];
  const by = (key: (g: Gear) => string) =>
    Object.entries(Object.groupBy(gear, key)) as [string, Gear[]][];
  const bySpent = (a: [string, Gear[]], b: [string, Gear[]]) => total(b[1]) - total(a[1]);

  const rows: [string, string, Gear[]][] = [
    ['Total', 'All gear', gear],
    ...by((g) => g.category)
      .sort(bySpent)
      .map(([key, items]): [string, string, Gear[]] => ['Category', categoryLabel(key), items]),
    ...by((g) => g.brand)
      .sort(bySpent)
      .map(([key, items]): [string, string, Gear[]] => ['Brand', key, items]),
    ...by((g) => g.purchaseDate?.slice(0, 4) ?? 'No date')
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]): [string, string, Gear[]] => ['Year', key, items]),
    ...places
      .map((p): [string, Gear[]] => [p.name, gear.filter((g) => g.placeId === p.id)])
      .concat([['No place yet', gear.filter(needsPlace)]])
      .filter(([, items]) => items.length)
      .sort(bySpent)
      .map(([name, items]): [string, string, Gear[]] => ['Place', name, items]),
  ];
  return [
    ['Group', 'Name', 'Items', 'Spent (PHP)', ...categories.map(categoryLabel).map(cell)],
    ...rows.map(([group, name, items]) => [
      group,
      cell(name),
      items.length,
      pesos(items),
      ...categories.map((c) => pesos(items.filter((g) => g.category === c))),
    ]),
  ]
    .map((row) => `${row.join(',')}\r\n`)
    .join('');
}
