import type { Gear, PackingList, TripInput } from './schemas.js';

/**
 * What can be read off an item's name: which mount it has, which device it belongs to.
 * The inventory has no columns for these, so the rules and the kit check work from text.
 */
const text = (g: Gear) => `${g.brand} ${g.name} ${g.notes}`.toLowerCase();
const has = (g: Gear, pattern: RegExp) => pattern.test(text(g));

const DEVICE =
  /\b(a[1679]\d{0,3}|m\d{2,3}|go ?\ds?|x[345]|hero ?\d+|mini ?\d|r\d{1,2}|z\d{1,2})\b/g;

/** Device models an item names, such as `m50` or `go3`. An LP-E12 battery belongs to the M50. */
export function devices(g: Gear): string[] {
  const found = [...text(g).matchAll(DEVICE)].map((m) => m[1].replace(' ', ''));
  if (has(g, /lp-?e12/)) found.push('m50');
  return [...new Set(found)];
}

const isCamera = (g: Gear) => g.category === 'camera';
const isDrone = (g: Gear) =>
  isCamera(g) && has(g, /\bdji\b.*\b(mini|air|mavic|avata|neo|flip)\b|drone/);
const isAction = (g: Gear) =>
  isCamera(g) && !isDrone(g) && has(g, /insta360|gopro|osmo|\bgo ?3|\bhero/);
const isBody = (g: Gear) => isCamera(g) && !isDrone(g) && !isAction(g);
/** Drones and action cameras have no mechanical shutter to count. */
export const hasShutter = isBody;

/** Why these items cannot be stored with this camera, worded to follow its name. Null when they can. */
export function attachProblem(
  items: (Pick<Gear, 'category'> & { id?: number })[],
  body: Gear,
  all: Gear[],
): string | null {
  if (!isCamera(body)) return 'is not a camera';
  if (items.some((i) => i.category === 'camera' || i.id === body.id))
    return 'cannot hold another camera';
  const lenses = items.filter((i) => i.category === 'lens');
  if (!lenses.length) return null;
  if (!isBody(body)) return 'does not take lenses';
  if (lenses.length > 1) return 'takes only one lens';
  const attached = all.find(
    (g) => g.bodyId === body.id && g.category === 'lens' && g.id !== lenses[0].id,
  );
  return attached ? `already has ${attached.name} on it` : null;
}

type Mount = 'E' | 'EF-M' | 'EF' | null;

export function mount(g: Gear): Mount {
  if (has(g, /ef-m|\bm50\b|eos m/)) return 'EF-M';
  if (has(g, /sony e\b|e-mount|\ba[1679]\d{0,3}\b/)) return 'E';
  if (has(g, /canon ef\b|\bef(-s)? ?\d/)) return 'EF';
  if (g.category === 'lens' && has(g, /sony/)) return 'E';
  if (g.category === 'lens' && has(g, /canon/)) return 'EF-M';
  return null;
}

const isAdapter = (g: Gear) => has(g, /ef to ef-m|ef-ef-?m/);

function focal(g: Gear) {
  const mm = text(g).match(/(\d+)(?:-(\d+))?\s?mm/);
  const stop = text(g).match(/f\/?(\d+(?:\.\d+)?)/);
  if (!mm) return null;
  return {
    wide: Number(mm[1]),
    long: Number(mm[2] ?? mm[1]),
    zoom: Boolean(mm[2]),
    stop: stop ? Number(stop[1]) : 9,
  };
}

function fits(lens: Gear, body: Gear, available: Gear[]): 'native' | 'adapted' | null {
  const [l, b] = [mount(lens), mount(body)];
  if (l && l === b) return 'native';
  if (l === 'EF' && b === 'EF-M' && available.some(isAdapter)) return 'adapted';
  return null;
}

const isBattery = (g: Gear) => has(g, /batter/) && !has(g, /dummy/);
const isCard = (g: Gear) => g.category === 'storage' && has(g, /\bsd|card|cf/);
const isMicroCard = (g: Gear) => isCard(g) && has(g, /micro/);

type Need = { test: (f: NonNullable<ReturnType<typeof focal>>) => boolean; why: string };
const TELE: Need = { test: (f) => f.long >= 200, why: 'Reaches animals behind barriers' };
const FAST: Need = { test: (f) => f.stop <= 2, why: 'Lets in enough light after dark and indoors' };
const PORTRAIT: Need = {
  test: (f) => f.stop <= 2 && f.long >= 30,
  why: 'Flattering length with a soft background',
};
const WIDE: Need = { test: (f) => f.wide <= 24, why: 'Wide enough for streets, rooms and views' };

const NEEDS: Record<TripInput['activities'][number], Need[]> = {
  zoo: [TELE],
  swimming: [],
  city: [WIDE],
  hike: [WIDE],
  landscape: [WIDE],
  party: [FAST, WIDE],
  portrait: [PORTRAIT],
  night: [FAST],
  vlog: [WIDE],
  aerial: [],
};

/** A packing list made without the model. It picks lens and body as a pair, then what they need. */
export function rulesList(gear: Gear[], trip: TripInput): PackingList {
  const pack = new Map<number, string>();
  const add = (g: Gear | undefined, reason: string) => {
    if (g && !pack.has(g.id)) pack.set(g.id, reason);
  };
  const packed = (test: (g: Gear) => boolean) => gear.some((g) => pack.has(g.id) && test(g));
  const doing = (...names: TripInput['activities']) =>
    names.some((n) => trip.activities.includes(n));
  const filming = trip.shooting !== 'photo' || doing('vlog');
  const light = trip.load === 'light';
  const full = trip.load === 'full';

  const byPrice = [...gear].sort((a, b) => (b.priceCentavos ?? 0) - (a.priceCentavos ?? 0));
  const bodies = byPrice.filter(isBody);
  const lenses = byPrice.filter((g) => g.category === 'lens');
  const onlyWater = trip.activities.every((a) => a === 'swimming' || a === 'aerial');

  const needs = [...new Set(trip.activities.flatMap((a) => NEEDS[a]))];
  if (onlyWater && !light && doing('swimming')) needs.push(WIDE);
  for (const need of light ? needs.slice(0, 2) : needs) {
    const pairs = lenses
      .filter((lens) => need.test(focal(lens) ?? { wide: 99, long: 0, zoom: false, stop: 9 }))
      .flatMap((lens) =>
        bodies.flatMap((body, rank) => {
          const fit = fits(lens, body, gear);
          if (!fit) return [];
          const cost = rank * 2 + (fit === 'adapted' ? 1 : 0) - (pack.has(lens.id) ? 5 : 0);
          return [{ lens, body, fit, cost }];
        }),
      )
      .sort((a, b) => a.cost - b.cost);
    const best = pairs[0];
    if (!best) continue;
    add(best.body, `Takes the ${best.lens.name}`);
    add(best.lens, need.why);
    if (best.fit === 'adapted')
      add(gear.find(isAdapter), `Joins ${best.lens.name} to ${best.body.name}`);
  }
  if (!onlyWater && !packed(isBody)) add(bodies[0], 'Your main camera');
  if (full) bodies.forEach((b) => add(b, 'Second body, so you change lenses less'));
  for (const body of bodies.filter((b) => pack.has(b.id))) {
    if (packed((g) => g.category === 'lens' && fits(g, body, gear) !== null)) continue;
    const lens = lenses.find((l) => fits(l, body, gear) === 'native');
    add(lens, `Everyday lens for the ${body.name}`);
  }

  if (doing('swimming') || (!light && doing('hike', 'vlog', 'city')))
    add(
      byPrice.find(isAction),
      doing('swimming') ? 'The camera that can get wet' : 'Hands-free clips',
    );
  if (doing('aerial') || (full && doing('landscape') && trip.weather.rain === 'dry'))
    add(gear.find(isDrone), 'Aerial shots');

  const owned = new Set(gear.filter((g) => pack.has(g.id)).flatMap(devices));
  const suits = (g: Gear) => {
    const d = devices(g);
    return !d.length || d.some((x) => owned.has(x));
  };
  const extras = gear.filter((g) => !isCamera(g) && g.category !== 'lens' && suits(g));
  const pick = (pattern: RegExp, reason: string, not = /$^/) =>
    add(
      extras.find((g) => has(g, pattern) && !has(g, not) && !pack.has(g.id)),
      reason,
    );

  const spares = extras.filter((g) => isBattery(g) && devices(g).length);
  (light ? spares.slice(0, 1) : spares).forEach((g) => add(g, 'Spare power for a full day'));
  if (packed(isBody))
    add(
      extras.find((g) => isCard(g) && !isMicroCard(g)),
      'Card for the camera',
    );
  if (packed(isDrone)) add(extras.find(isMicroCard), 'Card for the drone');
  if (packed(isBody)) pick(/leash|strap/, 'Keeps the camera on you', /mount/);
  if (doing('swimming')) {
    pick(/dive case|waterproof/, 'Seals the camera under water');
    pick(/wrist strap/, 'Stops it from sinking out of reach');
  }
  if (doing('landscape', 'zoo') && !light)
    pick(
      /\bcpl\b/,
      doing('zoo') ? 'Cuts reflections on enclosure glass' : 'Deepens sky, cuts glare',
    );
  if (doing('night', 'landscape', 'vlog') && !light) pick(/tripod/, 'Steady shots in low light');
  if (doing('party', 'night', 'portrait') && !light)
    add(
      extras.find((g) => g.category === 'lighting'),
      'Fill light for faces',
    );
  if (filming) {
    if (packed(isBody))
      add(
        extras.find((g) => g.category === 'audio'),
        'Clean sound for video',
      );
    if (trip.weather.temperature === 'hot' && !light) pick(/cooling fan/, 'Long clips in the heat');
    if (full) pick(/ronin|gimbal/, 'Smooth walking shots');
    if (trip.weather.rain === 'dry' && !light && !doing('night'))
      pick(/\bvnd\b/, 'Holds shutter speed in bright sun');
  }
  if (trip.weather.rain !== 'dry') pick(/rain ?(cover|coat)|dry ?bag/, 'Keeps the kit dry');
  if (light) pick(/mini.*\bbag\b/, 'Small bag for a small kit');
  if (!packed((g) => has(g, /\bbag\b/)))
    pick(/\bbag\b|backpack/, 'Carries the kit', /divider|clip/);

  const leave = [...bodies, ...lenses, ...gear.filter((g) => isDrone(g) || isAction(g))]
    .filter((g) => !pack.has(g.id))
    .slice(0, 6)
    .map((g) => ({ id: g.id, reason: 'Not needed for the activities you picked' }));

  return {
    source: 'rules',
    summary:
      'Made with the built-in rules: a camera and lens for each activity, then what they need to run.',
    pack: [...pack].map(([id, reason]) => ({ id, reason })),
    leave,
    cables: [],
    checks: weatherChecks(trip),
  };
}

export function weatherChecks(trip: TripInput): string[] {
  const checks: string[] = [];
  const { temperature, rain } = trip.weather;
  if (temperature === 'hot')
    checks.push('Do not leave the bag in a parked car. Heat damages batteries.');
  if (temperature === 'cold')
    checks.push('Keep spare batteries in an inside pocket. Cold drains them.');
  if (rain === 'wet') checks.push('Rain is likely. Bring a cover or a towel for the camera.');
  if (rain === 'maybe') checks.push('It may rain. Know where you will put the camera if it does.');
  if (trip.activities.includes('swimming'))
    checks.push('Check the seals, then rinse the gear in fresh water afterwards.');
  if (trip.activities.includes('aerial'))
    checks.push('Check that you may fly there, and do not fly in rain or strong wind.');
  return checks;
}

/** What is on the list, and what is stored with a listed camera and so comes along unlisted. */
const comingAlong = (listed: Gear[], all: Gear[]) =>
  all.filter((g) => listed.includes(g) || listed.some((camera) => camera.id === g.bodyId));

/** Each kind of charging cable the list needs right now, with the items it charges. */
export function cablesFor(listed: Gear[], all: Gear[]): { cable: string; gearIds: number[] }[] {
  const kinds = new Map<string, number[]>();
  for (const { id, cable } of comingAlong(listed, all))
    if (cable) kinds.set(cable, [...(kinds.get(cable) ?? []), id]);
  return [...kinds].map(([cable, gearIds]) => ({ cable, gearIds }));
}

/** Gaps in what is on the list right now, whoever made it. */
export function kitGaps(listed: Gear[], all: Gear[]): string[] {
  const gaps: string[] = [];
  const withListed = (g: Gear) => listed.some((camera) => camera.id === g.bodyId);
  const packed = comingAlong(listed, all);
  const bodies = packed.filter(isBody);
  const lenses = packed.filter((g) => g.category === 'lens');
  for (const body of bodies) {
    // An unknown mount is not reported: it would be a guess.
    if (mount(body) && !lenses.some((l) => l.bodyId === body.id || !mount(l) || fits(l, body, all)))
      gaps.push(`No lens on this list fits the ${body.name}.`);
  }
  for (const lens of lenses) {
    if (withListed(lens) || !mount(lens) || bodies.some((b) => !mount(b) || fits(lens, b, packed)))
      continue;
    const viaAdapter = bodies.some((b) => fits(lens, b, all) === 'adapted');
    gaps.push(
      viaAdapter
        ? `The ${lens.name} needs your EF to EF-M adapter, which is not on this list.`
        : `No camera on this list takes the ${lens.name}.`,
    );
  }
  if (packed.some((g) => isBody(g) || isDrone(g)) && !packed.some(isCard))
    gaps.push('No memory card on this list.');
  for (const camera of packed.filter((g) => isBody(g) || isDrone(g))) {
    const spareFor = (g: Gear) =>
      isBattery(g) &&
      (g.bodyId === camera.id || devices(g).some((d) => devices(camera).includes(d)));
    // DJI's Fly More kits come with extra batteries.
    if (packed.some(spareFor) || has(camera, /fly more/)) continue;
    gaps.push(
      all.some(spareFor)
        ? `Your spare battery for the ${camera.name} is not on this list.`
        : `You have no spare battery listed for the ${camera.name}. Charge the one inside it.`,
    );
  }
  return gaps;
}
