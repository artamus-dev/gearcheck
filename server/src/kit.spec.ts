import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { brandName, readGearCsv } from './csv.js';
import { Db } from './db.js';
import { GearService, PlacesController } from './gear.js';
import { cablesFor, devices, kitGaps, mount, rulesList } from './kit.js';
import { lastKnownByItem } from './movements.js';
import { cleanList, ModelService } from './model.service.js';
import type { Gear, ModelList, TripInput } from './schemas.js';
import { savingPlan } from './saving.js';
import { shotsPerMonth } from './shutter.js';
import { statsCsv } from './stats.js';
import { TripsService } from './trips.js';
import { WishesController } from './wishes.js';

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
  cable: '',
  placeId: null,
  bodyId: null,
  shutterLife: null,
  weightGrams: null,
  weightSource: 'weighed',
  protection: 'unknown',
  ipRating: '',
  ratedDepthM: null,
  protectionNote: '',
  status: 'use',
  retiredOn: null,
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

const service = () => {
  process.env.GEARCHECK_DB = ':memory:';
  const db = new Db();
  const gear = new GearService(db);
  const place = db.run("INSERT INTO places (name, code) VALUES ('Shelf', 'SHE')").id;
  const add = (g: Gear, over: Partial<Gear> = {}) => gear.create({ ...g, ...over }).id;
  const where = (id: number) => {
    const { placeId, bodyId } = gear.find(id);
    return { placeId, bodyId };
  };
  return { db, gear, place, add, where };
};

describe('gear stored with a camera', () => {
  it('counts as packed when its camera is on the list', () => {
    const inside = [m55, battery, card].map((g) => ({ ...g, bodyId: m50.id }));
    expect(kitGaps([m50], [m50, ...inside])).toEqual([]);
    expect(kitGaps([a6700], [a6700, m50, ...inside]).join()).toMatch(/No lens.*memory card/);
  });

  it('allows one lens per camera, and any number of other items', () => {
    const { gear, add, where } = service();
    const [body, first, second, sd, cell] = [m50, m55, ef70, card, battery].map((g) => add(g));
    const other = add(a6700);
    const flyer = add(drone);
    const attach = (gearIds: number[], bodyId: number) =>
      gear.move({ gearIds, placeId: null, bodyId });

    expect(() => attach([first, second], body)).toThrow('takes only one lens');
    attach([first, sd, cell], body);
    expect(() => attach([second], body)).toThrow(`already has ${m55.name} on it`);
    expect(() => gear.update(second, { ...ef70, bodyId: body })).toThrow('already has');
    expect(() => gear.create({ ...ef70, bodyId: body })).toThrow('already has');
    expect(() => gear.update(sd, { ...card, category: 'lens', bodyId: body })).toThrow('already');
    expect(where(second).bodyId).toBeNull();
    // Saving the attached lens again is not a second lens.
    expect(gear.update(first, { ...m55, bodyId: body }).bodyId).toBe(body);

    expect(() => attach([other], body)).toThrow('cannot hold another camera');
    expect(() => attach([second], flyer)).toThrow('does not take lenses');
    expect(() => attach([second], sd)).toThrow('is not a camera');
    expect(() => gear.update(other, { ...a6700, category: 'other', bodyId: other })).toThrow();
    expect(() => gear.update(body, { ...m50, category: 'other' })).toThrow('stored with this');

    attach([first], other);
    attach([second], body);
    expect([where(first).bodyId, where(second).bodyId]).toEqual([other, body]);
  });

  it('follows its camera, and stays in that place when the camera is deleted', () => {
    const { gear, place, add, where } = service();
    const body = add(m50);
    const [lens, sd] = [m55, card].map((g) => add(g, { bodyId: body }));
    gear.move({ gearIds: [body, lens], placeId: place, bodyId: null });
    expect(where(lens)).toEqual({ placeId: place, bodyId: body });
    expect(where(sd)).toEqual({ placeId: place, bodyId: body });
    gear.move({ gearIds: [lens], placeId: null, bodyId: null });
    expect(where(lens)).toEqual({ placeId: null, bodyId: null });
    gear.remove(body);
    expect(where(sd)).toEqual({ placeId: place, bodyId: null });
  });
});

describe('own brands and categories', () => {
  it('keeps one spelling, and knows the built-in names', () => {
    const { gear } = service();
    const first = gear.create({ ...card, category: 'Filters', brand: 'NiSi' });
    const second = gear.create({ ...card, category: ' filters', brand: 'nisi' });
    expect([second.category, second.brand]).toEqual(['Filters', 'NiSi']);
    expect(gear.create({ ...card, category: 'Memory Cards' }).category).toBe('storage');
    expect(gear.update(first.id, { ...first, category: 'cameras' }).category).toBe('camera');
  });
  it('imports them from a CSV only when they are in use', () => {
    const csv = 'name,category,purchase_price\nND8,filters,100\nSeat,sofa,5\n';
    const { gear } = service();
    expect(gear.import(csv).added).toBe(0);
    gear.create({ ...card, category: 'Filters' });
    expect(gear.import(csv)).toMatchObject({ added: 1, errors: [{ line: 3 }] });
  });
});

describe('shutter count', () => {
  it('takes one reading a day, only upwards, only for camera bodies', () => {
    const { gear, add } = service();
    const [body, flyer] = [add(m50), add(drone)];
    gear.addReading(body, { date: '2026-01-10', count: 5000 });
    gear.addReading(body, { date: '2026-01-10', count: 5100 });
    gear.addReading(body, { date: '2026-03-10', count: 6000 });
    expect(gear.readings().map((r) => r.count)).toEqual([6000, 5100]);
    expect(() => gear.addReading(body, { date: '2026-04-01', count: 600 })).toThrow('lower than');
    expect(() => gear.addReading(body, { date: '2026-02-01', count: 9000 })).toThrow('higher');
    expect(() => gear.addReading(body, { date: '2999-01-01', count: 9000 })).toThrow('not come');
    expect(() => gear.addReading(flyer, { date: '2026-01-10', count: 1 })).toThrow('bodies');
    gear.remove(body);
    expect(gear.readings()).toEqual([]);
  });
  it('works out the pace', () => {
    const at = (date: string, count: number) => ({ id: 1, gearId: 1, date, count });
    expect(shotsPerMonth([], '2026-01-01')).toBeNull();
    expect(shotsPerMonth([at('2026-01-02', 90)], '2026-01-01')).toBeNull();
    expect(shotsPerMonth([at('2026-01-31', 300)], '2026-01-01')).toBeCloseTo(304.4);
    // Two readings say more than the purchase date: the camera may have been bought used.
    expect(
      shotsPerMonth([at('2026-03-02', 9300), at('2026-01-31', 9000)], '2020-01-01'),
    ).toBeCloseTo(304.4);
  });
});

describe('a list after the gear changes', () => {
  it('is updated, but keeps what the owner packed, added and took off', async () => {
    const { db, gear, place, add } = service();
    const [body, lens, sd, cell, bag] = [m50, m55, card, battery, cabinet].map((g) => add(g));
    let picks = [body, lens, sd];
    const model = {
      info: () => ({ model: 'm', host: 'h' }),
      list: async (all: Gear[], t: TripInput) =>
        picks.length
          ? cleanList(
              {
                summary: '',
                checks: [],
                leave: [],
                cables: [],
                pack: picks.map((id) => ({ id, reason: 'r' })),
              } satisfies ModelList,
              all,
              t,
            )
          : null,
    } as unknown as ModelService;
    const trips = new TripsService(db, gear, model);
    const { id } = await trips.create(trip({}));
    const listed = () =>
      trips
        .find(id)
        .items.map((i) => i.gearId)
        .sort();

    gear.move({ gearIds: [body], placeId: place, bodyId: null });
    expect(trips.find(id).stale).toBe(false);

    trips.setItem(id, body, true);
    trips.addItem(id, { gearId: bag, reason: 'Added by you', packed: false });
    trips.removeItem(id, sd);
    const newer = add(ef70);
    expect(trips.find(id).stale).toBe(true);

    picks = [sd, newer, cell];
    await trips.refresh(id);
    expect(listed()).toEqual([body, bag, newer, cell].sort());
    expect(trips.find(id)).toMatchObject({ stale: false });
    expect(trips.find(id).items.find((i) => i.gearId === body)?.packed).toBe(true);

    gear.remove(cell);
    picks = [];
    await expect(trips.refresh(id)).rejects.toThrow('did not answer');
    expect(listed()).toEqual([body, bag, newer].sort());
    expect(trips.find(id).stale).toBe(true);
    expect(trips.keep(id).stale).toBe(false);
  });
});

describe('last known location', () => {
  const setUp = () => {
    const s = service();
    const model = { info: () => null, list: async () => null } as unknown as ModelService;
    const known = (id: number) => lastKnownByItem(s.gear.movements()).get(id);
    const lines = (id: number) =>
      s.gear
        .movements()
        .filter((m) => m.gearId === id)
        .map((m) => m.kind);
    return { ...s, trips: new TripsService(s.db, s.gear, model), known, lines };
  };

  it('follows a camera, and survives a cleared or deleted place', () => {
    const { db, gear, place, add, known, lines } = setUp();
    const body = add(m50);
    const lens = add(m55, { bodyId: body });
    expect(known(lens)).toMatchObject({ body: m50.name, place: null });
    gear.move({ gearIds: [body], placeId: place, bodyId: null });
    expect(known(lens)).toMatchObject({ body: m50.name, place: 'Shelf', code: 'SHE' });
    // Saving without a change of place adds nothing.
    const before = gear.movements().length;
    gear.update(body, { ...gear.find(body), notes: 'x' });
    expect(gear.movements()).toHaveLength(before);

    new PlacesController(db, gear).remove(place);
    expect(gear.find(body).placeId).toBeNull();
    expect(known(body)).toMatchObject({ kind: 'moved', place: 'Shelf' });
    expect(lines(body)).toEqual(['moved', 'moved']);
    expect(() => gear.seen({ gearIds: [body] })).toThrow('a place first');
  });

  it('knows what left for a trip and what came back', async () => {
    const { gear, place, add, known, lines, trips } = setUp();
    const body = add(m50, { placeId: place });
    const [sd, lens] = [card, m55].map((g) => add(g, { bodyId: body }));
    const { id } = await trips.create(trip({ startDate: new Date().toISOString().slice(0, 10) }));
    for (const g of [body, lens]) trips.addItem(id, { gearId: g, reason: 'r', packed: false });
    trips.removeItem(id, sd);

    trips.setItem(id, body, true);
    trips.setItem(id, body, true);
    expect(lines(body)).toEqual(['packed', 'moved']);
    // The card is not listed, but it is in the camera. The lens is listed and has its own tick.
    expect(known(sd)).toMatchObject({ kind: 'packed', trip: 'Trip' });
    expect(known(lens)?.kind).toBe('moved');
    trips.setItem(id, body, false);
    expect([known(body)?.kind, known(sd)?.kind]).toEqual(['moved', 'moved']);

    trips.setItem(id, body, true);
    gear.seen({ gearIds: [body] });
    expect(known(body)).toMatchObject({ kind: 'back', place: 'Shelf', trip: 'Trip' });
    trips.remove(id);
    expect(known(sd)).toMatchObject({ kind: 'packed', trip: 'Trip' });
  });

  it('forgets packing for a trip that is deleted before it starts', async () => {
    const { place, add, known, trips } = setUp();
    const body = add(m50, { placeId: place });
    const { id } = await trips.create(trip({ startDate: '2999-01-02' }));
    trips.addItem(id, { gearId: body, reason: 'r', packed: true });
    trips.setItem(id, body, true);
    expect(known(body)?.kind).toBe('packed');
    trips.remove(id);
    expect(known(body)?.kind).toBe('moved');
  });

  it('remembers packing when the list of a finished trip is tidied', async () => {
    const { place, add, known, trips } = setUp();
    const body = add(m50, { placeId: place });
    const { id } = await trips.create(trip({ startDate: '2020-01-02' }));
    trips.addItem(id, { gearId: body, reason: 'r', packed: true });
    trips.removeItem(id, body);
    expect(known(body)).toMatchObject({ kind: 'packed', trip: 'Trip' });
  });

  it('starts the history of an older database with where things are', () => {
    const { db, gear, place, add } = service();
    const [placed, unplaced] = [add(m50, { placeId: place }), add(card)];
    db.run('DELETE FROM movements');
    const again = new GearService(db);
    expect(again.movements()).toMatchObject([{ gearId: placed, kind: 'start', place: 'Shelf' }]);
    expect(unplaced).not.toBe(placed);
    new GearService(db);
    expect(gear.movements()).toHaveLength(1);
  });
});

describe('charging cables', () => {
  it('lists each kind once, also for what is stored with a listed camera', () => {
    const cam = { ...a6700, cable: 'USB-C' };
    const cage = { ...go3, cable: 'USB-C' };
    const charger = { ...battery, cable: 'Micro-USB', bodyId: cam.id };
    const gear = [cam, cage, charger, card];
    expect(cablesFor([cam, cage, card], gear)).toEqual([
      { cable: 'USB-C', gearIds: [cam.id, cage.id] },
      { cable: 'Micro-USB', gearIds: [charger.id] },
    ]);
    expect(cablesFor([card], gear)).toEqual([]);
  });

  it('shows the model advice, and still names a kind the model forgot', async () => {
    const { db, gear, add } = service();
    const cam = add({ ...a6700, cable: 'usb-c' });
    const charger = add({ ...battery, cable: 'Barrel plug' });
    expect(gear.find(cam).cable).toBe('USB-C');
    const model = {
      info: () => ({ model: 'm', host: 'h' }),
      list: async (all: Gear[], t: TripInput) =>
        cleanList(
          {
            summary: '',
            checks: [],
            leave: [],
            cables: [
              { cable: 'usb-c', advice: 'One is enough' },
              { cable: 'Lightning', advice: 'Not owned' },
            ],
            pack: [cam, charger].map((id) => ({ id, reason: 'r' })),
          },
          all,
          t,
        ),
    } as unknown as ModelService;
    const trips = new TripsService(db, gear, model);
    const { id } = await trips.create(trip({}));
    expect(trips.find(id).cables).toEqual(
      expect.arrayContaining([
        { cable: 'USB-C', gearIds: [cam], advice: 'One is enough' },
        { cable: 'Barrel plug', gearIds: [charger], advice: '' },
      ]),
    );
    expect(trips.removeItem(id, cam).cables).toHaveLength(1);

    gear.update(charger, { ...gear.find(charger), cable: '' });
    expect(trips.find(id)).toMatchObject({ stale: true, cables: [] });
  });
});

describe('hidden and retired gear', () => {
  const date = '2026-12-24';

  it('keeps a retired item on record, without a place, and frees what was stored with it', () => {
    const { gear, place, add, where } = service();
    const body = add(m50, { placeId: place });
    const lens = add(m55, { bodyId: body });
    gear.setStatus({ gearIds: [body], status: 'retired', date });
    expect(gear.find(body)).toMatchObject({ status: 'retired', retiredOn: date, placeId: null });
    expect(where(lens)).toEqual({ placeId: place, bodyId: null });
    expect(gear.list()).toHaveLength(2);
    expect(gear.owned().map((g) => g.id)).toEqual([lens]);
    expect(gear.movements().filter((m) => m.gearId === body)[0].kind).toBe('retired');

    // It cannot get a place again, by any route, until it is back in use.
    gear.move({ gearIds: [body], placeId: place, bodyId: null });
    gear.update(body, { ...gear.find(body), notes: 'Sold', placeId: place });
    expect(gear.find(body)).toMatchObject({ notes: 'Sold', status: 'retired', placeId: null });
    expect(() => gear.move({ gearIds: [lens], placeId: null, bodyId: body })).toThrow('is retired');

    gear.setStatus({ gearIds: [body], status: 'retired', date: '2027-01-01' });
    expect(gear.find(body).retiredOn).toBe(date);
    gear.setStatus({ gearIds: [body], status: 'use', date });
    expect(gear.find(body)).toMatchObject({ status: 'use', retiredOn: null });
  });

  it('hides an item without touching its place', () => {
    const { gear, place, add } = service();
    const bag = add(cabinet, { placeId: place });
    gear.setStatus({ gearIds: [bag], status: 'hidden', date });
    expect(gear.find(bag)).toMatchObject({ status: 'hidden', placeId: place, retiredOn: null });
    expect(gear.owned()).toHaveLength(1);
  });

  it('leaves retired gear out of new and upcoming lists, but not out of finished ones', async () => {
    const { db, gear, add } = service();
    const [body, lens, bag] = [m50, m55, cabinet].map((g) => add(g));
    const offered: number[][] = [];
    const model = {
      info: () => ({ model: 'm', host: 'h' }),
      list: async (all: Gear[], t: TripInput) => {
        offered.push(all.map((g) => g.id).sort());
        const pack = [body, lens, bag].map((id) => ({ id, reason: 'r' }));
        return cleanList({ summary: '', checks: [], leave: [], cables: [], pack }, all, t);
      },
    } as unknown as ModelService;
    const trips = new TripsService(db, gear, model);
    const next = await trips.create(trip({ startDate: '2099-01-02' }));
    const past = await trips.create(trip({ startDate: '2020-01-02' }));
    gear.setStatus({ gearIds: [bag], status: 'hidden', date });
    expect(trips.find(next.id)).toMatchObject({ stale: false });
    trips.setItem(next.id, lens, true);
    gear.setStatus({ gearIds: [lens], status: 'retired', date });

    const listed = (id: number) => trips.find(id).items.map((i) => i.gearId);
    expect(listed(next.id)).toEqual([body, bag]);
    expect(listed(past.id)).toEqual([body, lens, bag]);
    expect(trips.find(next.id).stale).toBe(true);
    await trips.refresh(next.id);
    expect(offered.at(-1)).toEqual([body, bag]);
    expect(listed(next.id)).toEqual([body, bag]);
    expect(() =>
      trips.addItem(next.id, { gearId: lens, reason: 'Added by you', packed: false }),
    ).toThrow('is retired');
  });
});

describe('wishlist', () => {
  const wish = {
    priceCentavos: 60_000_00,
    startCentavos: 0,
    targetDate: '2027-06-24',
    savings: [],
  };
  const on = (date: string, centavos: number) => ({ date, centavos });

  it('spreads the price over the months before the target month', () => {
    expect(savingPlan(wish, '2026-12-24')).toMatchObject({ months: 6, perMonth: 10_000_00 });
    expect(savingPlan({ ...wish, startCentavos: 30_000_00 }, '2026-12-31').perMonth).toBe(5_000_00);
    // Due this month or next month: all of it now.
    for (const targetDate of ['2026-12-31', '2027-01-01'])
      expect(savingPlan({ ...wish, targetDate }, '2026-12-24')).toMatchObject({
        months: 1,
        toGo: 60_000_00,
      });
  });

  it('keeps the amount steady after a saving, and raises it after a missed month', () => {
    const paid = { ...wish, savings: [on('2026-12-24', 4_000_00)] };
    expect(savingPlan(paid, '2026-12-25')).toMatchObject({ perMonth: 10_000_00, toGo: 6_000_00 });
    const full = { ...wish, savings: [on('2026-12-24', 10_000_00)] };
    expect(savingPlan(full, '2026-12-25')).toMatchObject({ perMonth: 10_000_00, toGo: 0 });
    expect(savingPlan(full, '2027-01-02')).toMatchObject({ perMonth: 10_000_00, months: 5 });
    expect(savingPlan(wish, '2027-01-02').perMonth).toBe(12_000_00);
  });

  it('never comes out short, and never asks for more than the price', () => {
    const odd = { ...wish, priceCentavos: 1_000_01, targetDate: '2027-03-10' };
    const { perMonth, months } = savingPlan(odd, '2026-12-24');
    expect(perMonth! * months!).toBeGreaterThanOrEqual(1_000_01);
    expect(savingPlan({ ...odd, targetDate: '2026-12-30' }, '2026-12-24').perMonth).toBe(1_000_01);
  });

  it('has no monthly amount when it is paid, late or undated', () => {
    const plan = (over: object) => savingPlan({ ...wish, ...over }, '2026-12-24');
    expect(plan({ startCentavos: 70_000_00 })).toMatchObject({ left: 0, late: false, toGo: null });
    expect(plan({ targetDate: '2026-12-23' })).toMatchObject({ late: true, perMonth: null });
    expect(plan({ targetDate: null })).toMatchObject({ late: false, perMonth: null });
  });

  it('saves, sorts by date and drops the savings of a deleted wish', () => {
    const { db } = service();
    const wishes = new WishesController(db);
    const add = (name: string, targetDate: string | null) =>
      wishes.create({ name, targetDate, priceCentavos: 100, startCentavos: 0, notes: '' });
    add('Someday', null);
    add('Later', '2027-09-01');
    add('Soon', '2027-02-01');
    expect(wishes.list().map((w) => w.name)).toEqual(['Soon', 'Later', 'Someday']);
    const { id } = wishes.list()[0];
    wishes.save(id, { date: '2026-12-24', centavos: 40 });
    wishes.save(id, { date: '2026-12-25', centavos: 10 });
    expect(wishes.list()[0].savings.map((s) => s.centavos)).toEqual([10, 40]);
    wishes.removeSaving(wishes.list()[0].savings[0].id);
    expect(wishes.list()[0].savings).toHaveLength(1);
    wishes.remove(id);
    expect(db.all('SELECT * FROM savings')).toEqual([]);
    expect(() => wishes.save(id, { date: '2026-12-24', centavos: 1 })).toThrow('no longer');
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
      cables: [],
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
  it('exports the overview, retired gear included', () => {
    const gear: Gear[] = [
      { ...item('A', 'Sony', 'camera', 900_50), purchaseDate: '2025-02-01', placeId: 1 },
      { ...item('B', '=SUM(A1)', 'lens', 100_00), purchaseDate: '2025-03-01', status: 'retired' },
      { ...item('C', 'Sony', 'Drones, big'), priceCentavos: null },
    ];
    const zero = ',0.00'.repeat(5);
    expect(statsCsv(gear, [{ id: 1, name: 'Dry "A"' }]).split('\r\n')).toEqual([
      'Group,Name,Items,Spent (PHP),"Cameras","Lenses","Accessories","Memory cards","Lighting","Audio","Other","Drones, big"',
      `Total,"All gear",3,1000.50,900.50,100.00${zero},0.00`,
      `Category,"Cameras",1,900.50,900.50,0.00${zero},0.00`,
      `Category,"Lenses",1,100.00,0.00,100.00${zero},0.00`,
      `Category,"Drones, big",1,0.00,0.00,0.00${zero},0.00`,
      `Brand,"Sony",2,900.50,900.50,0.00${zero},0.00`,
      `Brand,"'=SUM(A1)",1,100.00,0.00,100.00${zero},0.00`,
      `Year,"No date",1,0.00,0.00,0.00${zero},0.00`,
      `Year,"2025",2,1000.50,900.50,100.00${zero},0.00`,
      `Place,"Dry ""A""",1,900.50,900.50,0.00${zero},0.00`,
      `Place,"No place yet",1,0.00,0.00,0.00${zero},0.00`,
      '',
    ]);
  });
  it('explains a file with the wrong columns', () => {
    expect(readGearCsv('a,b\n1,2').errors[0].message).toContain('Missing columns');
  });
});
