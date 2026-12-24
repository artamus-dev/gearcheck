import { z } from 'zod';

export const CATEGORIES = [
  'camera',
  'lens',
  'accessory',
  'storage',
  'lighting',
  'audio',
  'other',
] as const;
export const CONDITIONS = ['new', 'like-new', 'good', 'fair', 'poor'] as const;
export const ACTIVITIES = [
  'zoo',
  'swimming',
  'city',
  'hike',
  'landscape',
  'party',
  'portrait',
  'night',
  'vlog',
  'aerial',
] as const;

const id = z.number().int().positive();
const isoDate = z.iso.date();

export const GearInput = z.object({
  name: z.string().trim().min(1, 'Give the item a name').max(200),
  brand: z.string().trim().max(80).default('Other'),
  category: z.enum(CATEGORIES),
  priceCentavos: z.number().int().min(0).max(100_000_000_00).nullable(),
  purchaseDate: isoDate.nullable(),
  serialNumber: z.string().trim().max(120).default(''),
  condition: z.enum(CONDITIONS),
  notes: z.string().trim().max(2000).default(''),
  placeId: id.nullable(),
});
export type GearInput = z.infer<typeof GearInput>;
export type Gear = GearInput & { id: number };

export const MoveInput = z.object({
  gearIds: z.array(id).min(1).max(1000),
  placeId: id.nullable(),
});
export type MoveInput = z.infer<typeof MoveInput>;

export const ImportInput = z.object({ csv: z.string().min(1).max(2_000_000) });
export type ImportInput = z.infer<typeof ImportInput>;

export const PlaceInput = z.object({
  name: z.string().trim().min(1, 'Give the place a name').max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3}$/, 'Use exactly three letters or digits'),
});
export type PlaceInput = z.infer<typeof PlaceInput>;
export type Place = PlaceInput & { id: number };

export const TripInput = z.object({
  name: z.string().trim().min(1, 'Give the trip a name').max(120),
  startDate: isoDate,
  days: z.number().int().min(1).max(60),
  activities: z.array(z.enum(ACTIVITIES)).min(1, 'Pick at least one activity'),
  weather: z.object({
    temperature: z.enum(['cold', 'mild', 'hot']),
    rain: z.enum(['dry', 'maybe', 'wet']),
  }),
  shooting: z.enum(['photo', 'video', 'both']),
  load: z.enum(['light', 'balanced', 'full']),
  notes: z.string().trim().max(500).default(''),
});
export type TripInput = z.infer<typeof TripInput>;

export const PackedInput = z.object({ packed: z.boolean() });
export type PackedInput = z.infer<typeof PackedInput>;

/** `reason` and `packed` come back when a removal is undone. */
export const AddItemInput = z.object({
  gearId: id,
  reason: z.string().trim().min(1).max(500).default('Added by you'),
  packed: z.boolean().default(false),
});
export type AddItemInput = z.infer<typeof AddItemInput>;

/** What the model must return. Ids are checked against the inventory afterwards. */
export type ModelList = z.infer<typeof ModelList>;
export const ModelList = z.object({
  summary: z.string(),
  pack: z.array(z.object({ id: z.number().int(), reason: z.string() })),
  leave: z.array(z.object({ id: z.number().int(), reason: z.string() })),
  checks: z.array(z.string()),
});

export interface PackingList {
  source: 'model' | 'rules';
  summary: string;
  pack: { id: number; reason: string }[];
  leave: { id: number; reason: string }[];
  checks: string[];
}
