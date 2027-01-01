import type { GearInput, TripInput, WishInput } from '../../server/src/schemas.ts';

/** A day relative to today, so the demo never looks old. */
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA');

async function post<T = { id: number }>(path: string, body: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`/api/${path}`, { method, body: JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error(`Demo data, ${path}: ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Made-up gear. The products exist, but nobody in particular owns this set. */
export async function seed() {
  const place = (name: string, code: string, color: string) =>
    post('places', { name, code, color }).then((p) => p.id);
  const shelf = await place('Study shelf', 'SHF', 'yellow');
  const drawer = await place('Desk drawer', 'DRW', 'blue');
  const closet = await place('Hall closet', 'HAL', 'orange');

  const add = (
    name: string,
    brand: string,
    category: string,
    pesos: number,
    boughtDaysAgo: number,
    rest: Partial<GearInput> = {},
  ) =>
    post('gear', {
      name,
      brand,
      category,
      priceCentavos: pesos * 100,
      purchaseDate: day(-boughtDaysAgo),
      condition: 'good',
      placeId: shelf,
      weightSource: 'looked-up',
      ...rest,
    }).then((g) => g.id);
  const resistant = { protection: 'resistant' } as const;
  const none = { protection: 'none' } as const;

  const body = await add('Sony a6400', 'Sony', 'camera', 48_000, 900, {
    ...resistant,
    weightGrams: 403,
    cable: 'Micro-USB',
    shutterLife: 200_000,
  });
  await add('Sony E 16-55mm f2.8', 'Sony', 'lens', 62_000, 640, {
    ...resistant,
    weightGrams: 494,
    bodyId: body,
    placeId: null,
  });
  await add('Sony E 11mm f1.8', 'Sony', 'lens', 28_000, 210, { ...resistant, weightGrams: 181 });
  await add('Sony E 55-210mm f4.5-6.3', 'Sony', 'lens', 12_500, 880, {
    ...none,
    weightGrams: 345,
    condition: 'fair',
  });
  await add('GoPro HERO12 Black', 'GoPro', 'camera', 21_000, 420, {
    weightGrams: 154,
    cable: 'USB-C',
    protection: 'waterproof',
    ratedDepthM: 10,
    protectionNote: 'The battery door must be closed.',
  });
  await add('DJI Mini 3', 'DJI', 'camera', 27_000, 330, {
    ...none,
    weightGrams: 248,
    placeId: closet,
  });
  await add('NP-FW50 battery for a6400', 'Sony', 'accessory', 3200, 890, {
    ...none,
    weightGrams: 42,
    placeId: drawer,
  });
  await add('GoPro Enduro battery for HERO12', 'GoPro', 'accessory', 1600, 400, {
    ...none,
    weightGrams: 31,
    placeId: drawer,
  });
  await add('SD card 64GB V60', 'Lexar', 'storage', 2400, 600, {
    ...resistant,
    weightGrams: 0,
    placeId: drawer,
  });
  await add('microSD card 128GB', 'Samsung', 'storage', 1300, 330, {
    ...resistant,
    weightGrams: 0,
    placeId: drawer,
  });
  await add('Carbon travel tripod', 'Ulanzi', 'accessory', 9800, 500, {
    ...resistant,
    weightGrams: 1100,
    placeId: closet,
  });
  await add('Camera rain cover', 'Generic', 'accessory', 650, 200, {
    ...resistant,
    weightGrams: 70,
    placeId: closet,
  });
  await add('Variable ND filter 67mm', 'Hoya', 'accessory', 3900, 180, { ...none, weightGrams: 0 });
  await add('Wireless microphone kit', 'Rode', 'audio', 13_500, 150, {
    cable: 'USB-C',
    placeId: drawer,
  });
  await add('Sling bag 6L', 'Generic', 'accessory', 4200, 700, {
    ...resistant,
    weightGrams: 620,
    placeId: closet,
  });
  const old = await add('Sony a5100', 'Sony', 'camera', 19_000, 2600, { condition: 'fair' });
  await post('gear/status', { gearIds: [old], status: 'retired', date: day(-850) });
  await add('Pocket LED light', 'Ulanzi', 'lighting', 1400, 60, { cable: 'USB-C', placeId: null });

  for (const [ago, count] of [
    [800, 2400],
    [400, 21_500],
    [20, 46_800],
  ])
    await post(`gear/${body}/shutter`, { date: day(-ago), count });

  const trip = {
    name: 'Island weekend',
    startDate: day(18),
    days: 4,
    activities: ['swimming', 'city'],
    weather: { temperature: 'hot', rain: 'maybe' },
    shooting: 'both',
    load: 'balanced',
    notes: '',
    weight: {
      limitGrams: 7000,
      bagGrams: 2100,
      containerGrams: 400,
      clothesGrams: 2600,
      otherGrams: 300,
    },
  } satisfies TripInput;
  const saved = await post<{ id: number; items: { gearId: number }[] }>('trips', trip);
  for (const { gearId } of saved.items.slice(0, 3))
    await post(`trips/${saved.id}/items/${gearId}`, { packed: true }, 'PUT');
  await post('trips', {
    ...trip,
    name: 'Mountain sunrise',
    startDate: day(75),
    days: 3,
    activities: ['hike', 'landscape', 'aerial'],
    weather: { temperature: 'cold', rain: 'dry' },
    weight: undefined,
  } satisfies TripInput);

  await post('wishes', {
    name: 'Sigma 56mm f1.4 (Sony E)',
    priceCentavos: 24_000_00,
    startCentavos: 6000_00,
    targetDate: day(150),
    notes: 'For portraits.',
  } satisfies WishInput);
  await post('wishes/1/savings', { date: day(-25), centavos: 3000_00 });
  await post('wishes', {
    name: 'Spare drone battery',
    priceCentavos: 3800_00,
    startCentavos: 0,
    targetDate: null,
    notes: '',
  } satisfies WishInput);
}
