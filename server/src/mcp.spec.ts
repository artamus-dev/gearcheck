import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { Db } from './db.js';
import { GearService } from './gear.js';
import { clothesGrams } from './kit.js';
import { logged, mcpFetch } from './mcp.js';
import { ModelService } from './model.service.js';
import { GearInput } from './schemas.js';
import { TripsService } from './trips.js';

process.env.GEARCHECK_DB = ':memory:';
delete process.env.AI_API_KEY;

function setup() {
  const db = new Db();
  const gear = new GearService(db);
  const trips = new TripsService(db, gear, new ModelService());
  const add = (name: string, category: string, over: Partial<GearInput> = {}) =>
    gear.create(
      GearInput.parse({
        name,
        category,
        priceCentavos: 123_456_00,
        purchaseDate: null,
        serialNumber: 'SECRET-SERIAL',
        condition: 'good',
        placeId: null,
        ...over,
      }),
    );
  const body = add('Sony a6700', 'camera', { weightGrams: 493, protection: 'resistant' });
  const lens = add('Sigma 18-50mm f2.8 (Sony E)', 'lens', {
    weightGrams: 290,
    protection: 'none',
    bodyId: body.id,
  });
  const strap = add('Wrist strap', 'accessory', { weightGrams: 0, protection: 'resistant' });
  const mystery = add('Magnetic mount', 'accessory');

  const handler = mcpFetch(gear, trips);
  const rpc = async (method: string, params: unknown) => {
    const response = await handler.fetch(
      new Request('http://localhost/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      }),
    );
    const text = await response.text();
    return JSON.parse(text.match(/^data: (\{.*)$/m)?.[1] ?? text).result;
  };
  const call = async (name: string, args: unknown) => {
    const result = await rpc('tools/call', { name, arguments: args });
    const text: string = result.content[0].text;
    return {
      error: result.isError ? text : null,
      text,
      data: result.isError ? null : JSON.parse(text),
    };
  };
  return { gear, trips, rpc, call, body, lens, strap, mystery };
}

const thailand = {
  days: 3,
  activities: ['vlog'],
  weather: { temperature: 'hot', rain: 'wet' },
};
const weight = { limitGrams: 10_000, bagGrams: 2500, containerGrams: 500 };
const trip = {
  ...thailand,
  name: 'Thailand',
  startDate: '2099-10-10',
  shooting: 'video',
  weatherReason: 'October is the wet season.',
  summary: 'One sealed body.',
};

describe('MCP tools', () => {
  it('offers four tools', async () => {
    const { tools } = await setup().rpc('tools/list', {});
    expect(tools.map((t: { name: string }) => t.name)).toEqual([
      'list_gear',
      'check_kit',
      'save_trip',
      'set_gear_specs',
    ]);
  });

  it('lists gear without prices or serial numbers', async () => {
    const { text, data } = await setup().call('list_gear', {});
    expect(text).not.toMatch(/SECRET|123456|price|serial/i);
    expect(data.find((g: { name: string }) => g.name === 'Wrist strap').missing).toEqual([]);
    expect(data.find((g: { name: string }) => g.name === 'Magnetic mount').missing).toEqual([
      'weight',
      'protection',
    ]);
  });

  it('adds up everything carried on, with what is stored with a camera', async () => {
    const { call, body, strap } = setup();
    const { data } = await call('check_kit', { gearIds: [body.id, strap.id], ...thailand, weight });
    expect(data.weight).toMatchObject({
      gearGrams: 783,
      clothesGrams: 2200,
      totalGrams: 783 + 2200 + 2500 + 500,
      fits: true,
      unknown: [],
    });
    expect(data.waterWarnings).toContain('Not protected from rain: Sigma 18-50mm f2.8 (Sony E).');
    expect(data.waterWarnings.join()).toContain('Sony a6700 is not protected with these lenses on');
  });

  it('never says a kit fits while a weight is missing', async () => {
    const { call, body, mystery } = setup();
    const kit = { ...thailand, weight };
    const unknownItem = await call('check_kit', { gearIds: [body.id, mystery.id], ...kit });
    expect(unknownItem.data.weight).toMatchObject({ fits: null, unknown: ['Magnetic mount'] });
    const unknownBag = await call('check_kit', {
      gearIds: [body.id],
      ...thailand,
      weight: { ...weight, bagGrams: null },
    });
    expect(unknownBag.data.weight.fits).toBe(null);
    const over = await call('check_kit', {
      gearIds: [body.id, mystery.id],
      ...thailand,
      weight: { ...weight, limitGrams: 5000 },
    });
    expect(over.data.weight.fits).toBe(false);
  });

  it('warns about swimming with nothing waterproof, or with no rated depth', async () => {
    const { call, gear, body } = setup();
    const kit = { gearIds: [body.id], ...thailand, activities: ['swimming'] };
    expect((await call('check_kit', kit)).data.waterWarnings).toContain(
      'No camera on this list is waterproof by itself.',
    );
    gear.setSpecs({ items: [{ id: body.id, protection: 'waterproof' }] });
    expect((await call('check_kit', kit)).data.waterWarnings).toContain(
      'No rated depth is recorded for: Sony a6700.',
    );
  });

  it('saves a trip that the app does not rewrite, and follows its weight', async () => {
    const { call, trips, gear, body, lens, mystery } = setup();
    const { data } = await call('save_trip', {
      ...trip,
      weight,
      pack: [{ id: body.id, reason: 'Sealed body' }],
      leave: [{ id: mystery.id, reason: 'No use' }],
    });
    const saved = trips.find(data.id);
    expect(saved).toMatchObject({ source: 'agent', stale: false, weight: { totalGrams: 5983 } });
    expect(saved.summary).toContain('wet season');

    gear.setSpecs({ items: [{ id: mystery.id, weightGrams: 100, protection: 'resistant' }] });
    expect(trips.find(data.id).stale).toBe(false);
    expect(
      trips.addItem(data.id, { gearId: mystery.id, reason: 'x', packed: false }).weight,
    ).toMatchObject({ totalGrams: 6083, fits: true });
    const warning = expect.stringMatching(/^Not protected from rain: .*Magnetic mount/);
    expect(trips.find(data.id).gaps).not.toContainEqual(warning);
    gear.setSpecs({ items: [{ id: mystery.id, protection: 'none' }] });
    expect(trips.find(data.id).gaps).toContainEqual(warning);
    gear.remove(lens.id);
    expect(trips.find(data.id).stale).toBe(true);
    await expect(trips.refresh(data.id)).rejects.toThrow('Ask it for a new one');
  });

  it('refuses gear that is not owned, and saves nothing', async () => {
    const { call, trips, gear, body, mystery } = setup();
    gear.setStatus({ gearIds: [mystery.id], status: 'retired', date: '2027-01-02' });
    const pack = [body.id, mystery.id, 999].map((id) => ({ id, reason: 'x' }));
    expect((await call('save_trip', { ...trip, pack })).error).toContain(`${mystery.id}, 999`);
    expect((await call('save_trip', { ...trip, pack: [pack[0], pack[0]] })).error).toBeTruthy();
    expect((await call('check_kit', { ...thailand, gearIds: [999] })).error).toContain('999');
    expect(trips.list()).toEqual([]);
  });

  it('fills in specs, all or none, and never replaces a weight the owner set', async () => {
    const { call, gear, body, mystery } = setup();
    const both = [
      {
        id: mystery.id,
        weightGrams: 80,
        protection: 'waterproof',
        ratedDepthM: 10,
        ipRating: 'IPX8',
      },
      { id: body.id, weightGrams: 1 },
    ];
    expect((await call('set_gear_specs', { items: both })).error).toContain(
      'The owner set the weight',
    );
    expect(gear.find(mystery.id).weightGrams).toBe(null);

    await call('set_gear_specs', { items: [both[0]] });
    expect(gear.find(mystery.id)).toMatchObject({
      weightGrams: 80,
      weightSource: 'looked-up',
      ratedDepthM: 10,
      ipRating: 'IPX8',
      serialNumber: 'SECRET-SERIAL',
    });
    await call('set_gear_specs', { items: [{ id: mystery.id, protection: 'none' }] });
    expect(gear.find(mystery.id)).toMatchObject({ weightGrams: 80, ratedDepthM: null });
  });
});

it('logs each tool call once, also when its arguments are refused', async () => {
  const { gear, trips, body } = setup();
  const lines: string[] = [];
  const handler = logged(mcpFetch(gear, trips), (line) => lines.push(line));
  const send = async (method: string, params: unknown) => {
    const parsedBody = { jsonrpc: '2.0', id: 1, method, params };
    const headers = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    };
    const request = new Request('http://localhost/mcp', { method: 'POST', headers });
    return (await handler.fetch(request, { parsedBody })).text();
  };
  await send('tools/list', {});
  await send('tools/call', {
    name: 'check_kit',
    arguments: { ...thailand, gearIds: [body.id] },
  });
  await send('tools/call', { name: 'check_kit', arguments: { gearIds: 'a\nb' } });
  await vi.waitFor(() => expect(lines).toHaveLength(2));
  expect(lines[0]).toMatch(/^"check_kit" ok \d+ ms \{"days":3/);
  expect(lines[1]).toMatch(/^"check_kit" failed \d+ ms .*gearIds/);
  expect(lines.join('')).not.toContain('\n');
});

it('estimates clothes, and stops adding after five days', () => {
  expect(clothesGrams({ temperature: 'hot', rain: 'wet' }, 3)).toBe(2200);
  expect(clothesGrams({ temperature: 'cold', rain: 'dry' }, 14)).toBe(5500);
});
