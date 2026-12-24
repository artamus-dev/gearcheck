/**
 * One line in an item's history. Names are copied in, so a line still reads right after its place,
 * camera or trip is renamed or deleted.
 * - start: where it was when tracking began
 * - moved: its place or camera changed. All names are null when its place was cleared
 * - packed: ticked on a packing list
 * - back: confirmed home after a trip
 * - seen: confirmed to be in its place
 * - retired: no longer owned
 */
export interface Movement {
  id: number;
  gearId: number;
  at: string;
  kind: 'start' | 'moved' | 'packed' | 'back' | 'seen' | 'retired';
  placeId: number | null;
  code: string | null;
  place: string | null;
  body: string | null;
  tripId: number | null;
  trip: string | null;
}

/** The newest line that says where the item was. Expects one item's lines, newest first. */
export const lastKnown = (movements: Movement[]) =>
  movements.find((m) => m.place !== null || m.body !== null || m.trip !== null);

/** Last known line per item, from everyone's lines, newest first. */
export function lastKnownByItem(movements: Movement[]): Map<number, Movement> {
  const known = new Map<number, Movement>();
  for (const m of movements) if (!known.has(m.gearId) && lastKnown([m])) known.set(m.gearId, m);
  return known;
}

export const isOut = (known: Movement | undefined) => known?.kind === 'packed';
