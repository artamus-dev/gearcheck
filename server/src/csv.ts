import { parse } from 'csv-parse/sync';
import { CATEGORIES, categoryKey } from './lists.js';
import { GearInput } from './schemas.js';

const REQUIRED = ['name', 'category', 'purchase_price'];

const BRANDS = [
  'Canon',
  'Sony',
  'Sigma',
  'DJI',
  'JJC',
  'Ulanzi',
  'Insta360',
  'SmallRig',
  'SanDisk',
  'Lexar',
  'Viltrox',
  'Sennheiser',
  'Peak Design',
  'K&F Concept',
  'GoPro',
  'Nikon',
  'Fujifilm',
  'Panasonic',
  'Tamron',
  'Tokina',
  'Samyang',
  'TTArtisan',
  '7Artisans',
  'Godox',
  'Røde',
  'Manfrotto',
  'Other',
];

/** One spelling per brand: an existing one in the inventory, then a known one, then as typed. */
export function brandName(raw: string, existing: string[]): string {
  const brand = raw.trim() || 'Other';
  const same = (other: string) => other.toLowerCase() === brand.toLowerCase();
  return existing.find(same) ?? BRANDS.find(same) ?? brand;
}

export interface CsvResult {
  rows: GearInput[];
  errors: { line: number; message: string }[];
}

/** `own` lists the owner's categories. Others are refused, so a typing mistake does not become one. */
export function readGearCsv(csv: string, own: string[] = []): CsvResult {
  let records: { record: Record<string, string>; info: { lines: number } }[];
  try {
    records = parse(csv, {
      columns: (header: string[]) => header.map((h) => h.trim().toLowerCase()),
      bom: true,
      info: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as unknown as typeof records;
  } catch (error) {
    return { rows: [], errors: [{ line: 1, message: (error as Error).message }] };
  }
  if (!records.length) return { rows: [], errors: [{ line: 1, message: 'The file has no rows.' }] };
  const missing = REQUIRED.filter((column) => !(column in records[0].record));
  if (missing.length)
    return { rows: [], errors: [{ line: 1, message: `Missing columns: ${missing.join(', ')}` }] };

  const result: CsvResult = { rows: [], errors: [] };
  for (const { record, info } of records) {
    const price = record.purchase_price.replace(/[₱,\s]/g, '');
    const category = categoryKey(record.category, own);
    if (category && !CATEGORIES.has(category) && !own.includes(category)) {
      result.errors.push({
        line: info.lines,
        message: `"${category}" is not one of your categories. Add it to an item first.`,
      });
      continue;
    }
    const parsed = GearInput.safeParse({
      name: record.name,
      brand: record.brand ?? '',
      category,
      priceCentavos: price ? Math.round(Number(price) * 100) : null,
      purchaseDate: record.purchase_date || null,
      serialNumber: record.serial_number ?? '',
      condition: record.condition?.toLowerCase() || 'good',
      notes: record.notes ?? '',
      placeId: null,
    });
    if (parsed.success) result.rows.push(parsed.data);
    else
      result.errors.push({
        line: info.lines,
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
  }
  return result;
}
