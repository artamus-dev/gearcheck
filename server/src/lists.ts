/** Lists the server and the web app share. Kept free of imports so the web bundle stays small. */

export const PLACE_COLORS = [
  'yellow',
  'blue',
  'orange',
  'violet',
  'cyan',
  'pink',
  'sand',
  'grey',
] as const;
export type PlaceColor = (typeof PLACE_COLORS)[number];

/**
 * - use: in the gear list
 * - hidden: still owned, but kept out of the gear list and of what needs a place, like a dry cabinet
 * - retired: no longer owned. It only counts in what was spent
 */
export const STATUSES = ['use', 'hidden', 'retired'] as const;
export type Status = (typeof STATUSES)[number];

export const isOwned = (g: { status: Status }) => g.status !== 'retired';
export const inUse = (g: { status: Status }) => g.status === 'use';
export const needsPlace = (g: { status: Status; placeId: number | null }) =>
  inUse(g) && g.placeId === null;

/** How much water an item withstands by itself. What makers call "weather sealed" is resistant. */
export const PROTECTIONS = ['unknown', 'none', 'resistant', 'waterproof'] as const;
export const WEIGHT_SOURCES = ['looked-up', 'weighed'] as const;

interface Specs {
  weightGrams: number | null;
  protection: (typeof PROTECTIONS)[number];
}
/** What is still to be filled in. An item with nothing missing is verified. Negligible (0 g) counts as known. */
export const missingSpecs = (g: Specs) => [
  ...(g.weightGrams === null ? ['weight'] : []),
  ...(g.protection === 'unknown' ? ['protection'] : []),
];

/** Built-in categories. The packing rules depend on these keys. */
export const CATEGORIES = new Map([
  ['camera', 'Cameras'],
  ['lens', 'Lenses'],
  ['accessory', 'Accessories'],
  ['storage', 'Memory cards'],
  ['lighting', 'Lighting'],
  ['audio', 'Audio'],
  ['other', 'Other'],
]);

/** The end that goes into the item. The owner can add other kinds. */
export const CABLES = ['USB-C', 'Micro-USB', 'Mini-USB', 'Lightning'];

/** The owner's own categories are stored under the name they typed. */
export const categoryLabel = (key: string) => CATEGORIES.get(key) ?? key;

/** One spelling per category: a built-in one by key or name, then one already in use, then as typed. */
export function categoryKey(raw: string, used: string[]): string {
  const typed = raw.trim();
  const same = (other: string) => other.toLowerCase() === typed.toLowerCase();
  const builtIn = [...CATEGORIES].find(([key, label]) => same(key) || same(label));
  return builtIn?.[0] ?? used.find(same) ?? typed;
}
