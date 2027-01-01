import { z } from 'zod';
import { PLACE_COLORS, PROTECTIONS, STATUSES, WEIGHT_SOURCES, type Status } from './lists.js';
import type { Saving } from './saving.js';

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
const MAX_CENTAVOS = 100_000_000_00;

const grams = z.number().int().min(0).max(100_000);
const specs = {
  /** Everything the item puts in the bag. Null is unknown, 0 is negligible. */
  weightGrams: grams.nullable(),
  weightSource: z.enum(WEIGHT_SOURCES),
  protection: z.enum(PROTECTIONS),
  /** As the maker prints it. */
  ipRating: z.string().trim().max(20),
  /** Without a dive case. Only for waterproof items. */
  ratedDepthM: z.number().positive().max(1000).nullable(),
  protectionNote: z.string().trim().max(300),
};

export const GearInput = z.object({
  name: z.string().trim().min(1, 'Give the item a name').max(200),
  brand: z.string().trim().max(80).default('Other'),
  category: z.string().trim().min(1, 'Choose a category').max(40),
  priceCentavos: z.number().int().min(0).max(MAX_CENTAVOS).nullable(),
  purchaseDate: isoDate.nullable(),
  serialNumber: z.string().trim().max(120).default(''),
  condition: z.enum(CONDITIONS),
  notes: z.string().trim().max(2000).default(''),
  /** Kind of charging cable it needs. Empty when it needs none, or none is recorded. */
  cable: z.string().trim().max(40).default(''),
  placeId: id.nullable(),
  /** The camera this item is stored with. It then has no place of its own: it follows the camera's. */
  bodyId: id.nullable().default(null),
  /** Shots the maker rates a camera's shutter for, as entered by the owner. */
  shutterLife: z.number().int().min(1).max(10_000_000).nullable().default(null),
  weightGrams: specs.weightGrams.default(null),
  weightSource: specs.weightSource.default('weighed'),
  protection: specs.protection.default('unknown'),
  ipRating: specs.ipRating.default(''),
  ratedDepthM: specs.ratedDepthM.default(null),
  protectionNote: specs.protectionNote.default(''),
});
export type GearInput = z.infer<typeof GearInput>;
export type Gear = GearInput & { id: number; status: Status; retiredOn: string | null };

/** Fields left out stay as they are. */
export const SpecsInput = z.object({
  items: z.array(z.object(specs).partial().extend({ id })).min(1).max(200),
});
export type SpecsInput = z.infer<typeof SpecsInput>;

export const MoveInput = z.object({
  gearIds: z.array(id).min(1).max(1000),
  placeId: id.nullable(),
  bodyId: id.nullable().default(null),
});
export type MoveInput = z.infer<typeof MoveInput>;

export const StatusInput = z.object({
  gearIds: z.array(id).min(1).max(1000),
  status: z.enum(STATUSES),
  /** Today where the owner is. */
  date: isoDate,
});
export type StatusInput = z.infer<typeof StatusInput>;

export const SeenInput = z.object({ gearIds: z.array(id).min(1).max(1000) });
export type SeenInput = z.infer<typeof SeenInput>;

export const ReadingInput = z.object({
  date: isoDate,
  count: z.number().int().min(0).max(10_000_000),
});
export type ReadingInput = z.infer<typeof ReadingInput>;

export const ImportInput = z.object({ csv: z.string().min(1).max(2_000_000) });
export type ImportInput = z.infer<typeof ImportInput>;

export const PlaceInput = z.object({
  name: z.string().trim().min(1, 'Give the place a name').max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3}$/, 'Use exactly three letters or digits'),
  color: z.enum(PLACE_COLORS).default('yellow'),
});
export type PlaceInput = z.infer<typeof PlaceInput>;
export type Place = PlaceInput & { id: number };

export const WishInput = z.object({
  name: z.string().trim().min(1, 'Give the wish a name').max(200),
  priceCentavos: z.number().int().min(1, 'Enter a price').max(MAX_CENTAVOS),
  /** Saved before the owner started to log savings here. */
  startCentavos: z.number().int().min(0).max(MAX_CENTAVOS).default(0),
  targetDate: isoDate.nullable(),
  notes: z.string().trim().max(2000).default(''),
});
export type WishInput = z.infer<typeof WishInput>;
export type Wish = WishInput & { id: number; savings: Saving[] };

export const SavingInput = z.object({
  date: isoDate,
  centavos: z.number().int().min(1).max(MAX_CENTAVOS),
});
export type SavingInput = z.infer<typeof SavingInput>;

/** What else counts toward a weight limit. */
export const WeightPlan = z.object({
  limitGrams: grams.min(1),
  /** Null when the owner does not know it. */
  bagGrams: grams.nullable(),
  containerGrams: grams,
  clothesGrams: grams,
  otherGrams: grams,
});
export type WeightPlan = z.infer<typeof WeightPlan>;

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
  weight: WeightPlan.optional(),
});
export type TripInput = z.infer<typeof TripInput>;

export const PackedInput = z.object({ packed: z.boolean() });
export type PackedInput = z.infer<typeof PackedInput>;

export const ADDED_BY_OWNER = 'Added by you';

/** `reason` and `packed` come back when a removal is undone. */
export const AddItemInput = z.object({
  gearId: id,
  reason: z.string().trim().min(1).max(500).default(ADDED_BY_OWNER),
  packed: z.boolean().default(false),
});
export type AddItemInput = z.infer<typeof AddItemInput>;

/** What the model must return. Ids are checked against the inventory afterwards. */
export type ModelList = z.infer<typeof ModelList>;
export const ModelList = z.object({
  summary: z.string(),
  pack: z.array(z.object({ id: z.number().int(), reason: z.string() })),
  leave: z.array(z.object({ id: z.number().int(), reason: z.string() })),
  cables: z.array(z.object({ cable: z.string(), advice: z.string() })),
  checks: z.array(z.string()),
});

export interface PackingList {
  source: 'model' | 'rules' | 'agent';
  summary: string;
  pack: { id: number; reason: string }[];
  leave: { id: number; reason: string }[];
  cables: { cable: string; advice: string }[];
  checks: string[];
}
