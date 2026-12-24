import { describe, expect, it } from 'vitest';
import { brandName, readGearCsv } from './csv.js';
import { devices, kitGaps, mount, rulesList } from './kit.js';
import { cleanList } from './model.service.js';
import type { Gear, TripInput } from './schemas.js';

let nextId = 1;
const item = (name: string, brand: string, category: Gear['category'], price = 100): Gear => ({
  id: nextId++,
  name,
  brand,
  category,
  priceCentavos: price,
  purchaseDate: null,
  serialNumber: '',
  condition: 'new',
  notes: '',
  placeId: null,
});

const a6700 = item('Sony Alpha a6700 (ILCE-A6700)', 'Sony', 'camera', 900);
const m50 = item('M50 Mark II', 'Canon', 'camera', 500);
const go3 = item('GO 3 128GB - Black', 'Insta360', 'camera', 300);
const drone = item('Mini 4 Pro (Fly More)', 'DJI', 'camera', 400);
const e1850 = item('Sigma 18-50mm f2.8 (Sony E)', 'Sigma', 'lens');
const ef70 = item('Sigma 70-300mm f4-5.6 (Canon EF)', 'Sigma', 'lens');
const m55 = item('EF-M 55-200mm f4.5-6.3', 'Canon', 'lens');
const adapter = item('EF to EF-M Adapter', 'Viltrox', 'accessory');
const battery = item('Wasabi LP-E12 Battery + Charger', 'Other', 'other');
const card = item('Extreme Pro SD Card', 'SanDisk', 'storage');
const x4 = item('Insta360 X4 Battery + Fast Charger', 'Insta360', 'other');
const dive = item('GO 3 dive case', 'Insta360', 'accessory');
const cabinet = item('Dry Cabinet', 'Other', 'other');
const all = [a6700, m50, go3, drone, e1850, ef70, m55, adapter, battery, card, x4, dive, cabinet];

const trip = (over: Partial<TripInput>): TripInput => ({
  name: 'Trip',
  startDate: '2027-01-02',
  days: 1,
  activities: ['zoo'],
  weather: { temperature: 'hot', rain: 'dry' },
  shooting: 'photo',
  load: 'balanced',
  notes: '',
  ...over,
});
const ids = (gear: Gear[], t: TripInput) => rulesList(gear, t).pack.map((p) => p.id);

describe('reading gear names', () => {
  it('finds mounts and devices', () => {
    expect([a6700, m50, e1850, ef70, m55].map(mount)).toEqual(['E', 'EF-M', 'E', 'EF', 'EF-M']);
    expect(devices(battery)).toEqual(['m50']);
    expect(devices(x4)).toEqual(['x4']);
    expect(devices(dive)).toEqual(['go3']);
    // A GO 3 dive case must never be matched to a GO 3S: it would flood.
    expect(devices(item('Insta360 GO 3S 128GB', 'Insta360', 'camera'))).toEqual(['go3s']);
  });
});

describe('rules list', () => {
  it('brings the camera the zoo lens fits, not the dearest camera', () => {
    const list = ids(all, trip({}));
    expect(list).toEqual(expect.arrayContaining([m50.id, m55.id, battery.id, card.id]));
    expect(list).not.toContain(adapter.id);
  });
  it('adds the adapter when only an EF lens reaches', () => {
    expect(
      ids(
        all.filter((g) => g !== m55),
        trip({}),
      ),
    ).toEqual(expect.arrayContaining([m50.id, ef70.id, adapter.id]));
  });
  it('takes only the action camera and its case into the water when packing light', () => {
    const list = ids(all, trip({ activities: ['swimming'], load: 'light' }));
    expect(list).toEqual(expect.arrayContaining([go3.id, dive.id]));
    expect(list).not.toContain(a6700.id);
  });
  it('leaves the dive case home when the only action camera is another model', () => {
    const go3s = item('Insta360 GO 3S 128GB', 'Insta360', 'camera');
    expect(ids([go3s, dive], trip({ activities: ['swimming'], load: 'light' }))).toEqual([go3s.id]);
  });
  it('packs a microphone only with a camera that takes one', () => {
    const mic = item('MKE200 Microphone', 'Sennheiser', 'audio');
    const swim = trip({ activities: ['swimming'], load: 'light', shooting: 'video' });
    expect(ids([...all, mic], swim)).not.toContain(mic.id);
    expect(ids([...all, mic], { ...swim, activities: ['vlog'] })).toContain(mic.id);
  });
  it('never packs the dry cabinet or parts for a camera that is not owned', () => {
    const everything = trip({
      activities: [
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
      ],
      load: 'full',
      shooting: 'both',
    });
    const list = ids(all, everything);
    expect(list).not.toContain(cabinet.id);
    expect(list).not.toContain(x4.id);
    expect(new Set(list).size).toBe(list.length);
  });
  it('copes with an inventory that has no camera', () => {
    expect(ids([cabinet], trip({}))).toEqual([]);
  });
});

describe('kit gaps', () => {
  it('names the missing lens, adapter, card and battery', () => {
    expect(kitGaps([a6700], all).join()).toMatch(/No lens.*memory card.*no spare battery/i);
    expect(kitGaps([m50, ef70, card, battery], all)).toEqual([expect.stringContaining('adapter')]);
    expect(kitGaps([m50, m55, card, battery], all)).toEqual([]);
  });
});

describe('model answers', () => {
  it('drops unknown and repeated ids, and rejects an empty list', () => {
    const answer = {
      summary: '',
      checks: [],
      pack: [
        { id: m50.id, reason: 'a' },
        { id: 9999, reason: 'b' },
        { id: m50.id, reason: 'c' },
      ],
      leave: [{ id: m50.id, reason: 'd' }],
    };
    expect(cleanList(answer, all, trip({}))).toMatchObject({
      pack: [{ id: m50.id, reason: 'a' }],
      leave: [],
    });
    expect(cleanList({ ...answer, pack: [{ id: 9999, reason: '' }] }, all, trip({}))).toBeNull();
  });
});

describe('CSV', () => {
  const header = 'name,brand,category,purchase_price,purchase_date,serial_number,condition,notes\n';
  it('reads quotes and centavos, and reports bad rows by line', () => {
    const { rows, errors } = readGearCsv(
      `${header}"Frame, Stick",other,accessory,"2,393.26",2025-01-11,,new,\nBad,other,sofa,x,2025-13-01,,new,\n`,
    );
    expect(rows).toMatchObject([{ name: 'Frame, Stick', priceCentavos: 239326 }]);
    expect(errors).toMatchObject([{ line: 3 }]);
  });
  it('keeps one spelling per brand', () => {
    expect(brandName('canon', [])).toBe('Canon');
    expect(brandName('SIGMA', ['sigma'])).toBe('sigma');
    expect(brandName('', [])).toBe('Other');
  });
  it('explains a file with the wrong columns', () => {
    expect(readGearCsv('a,b\n1,2').errors[0].message).toContain('Missing columns');
  });
});
