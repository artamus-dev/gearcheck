import type { Gear, Place, Trip } from './api.ts';

/** Stands in for the place of hidden gear that has none, such as the cabinet itself. */
export const NOT_NEEDED: Place = { id: 0, code: '---', name: 'No place needed', color: 'grey' };

export type Stop = { place: Place | undefined; items: (Trip['items'][number] & { gear: Gear })[] };

/** The packing list as stops through the house: fullest place first, unknown places last. */
export function groupByPlace(trip: Trip, gear: Gear[], places: Place[]): Stop[] {
  const stops = new Map<number | null, Stop>();
  for (const item of trip.items) {
    const found = gear.find((g) => g.id === item.gearId);
    if (!found) continue;
    const place =
      places.find((p) => p.id === found.placeId) ??
      (found.status === 'hidden' ? NOT_NEEDED : undefined);
    const key = place?.id ?? null;
    if (!stops.has(key)) stops.set(key, { place, items: [] });
    stops.get(key)!.items.push({ ...item, gear: found });
  }
  // Items stored with a listed camera come right after it.
  for (const stop of stops.values()) {
    const partOf = (body: Gear) => stop.items.filter((i) => i.gear.bodyId === body.id);
    const inside = new Set(stop.items.flatMap((i) => partOf(i.gear)));
    stop.items = stop.items.filter((i) => !inside.has(i)).flatMap((i) => [i, ...partOf(i.gear)]);
  }
  return [...stops.values()].sort(
    (a, b) =>
      Number(!a.place) - Number(!b.place) ||
      b.items.length - a.items.length ||
      (a.place?.name ?? '').localeCompare(b.place?.name ?? ''),
  );
}

/** Suggests a free code: "Dry cabinet" gives DRY, then DCA, then DR2. */
export function suggestCode(name: string, taken: string[]): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean);
  const letters = words.join('');
  if (!letters) return '';
  const options = [
    words[0].slice(0, 3),
    `${words[0][0]}${words[1] ?? ''}`.slice(0, 3),
    letters.slice(0, 3),
    ...Array.from({ length: 8 }, (_, i) => `${letters.padEnd(2, 'X').slice(0, 2)}${i + 2}`),
  ];
  return options.find((code) => code.length === 3 && !taken.includes(code)) ?? '';
}
