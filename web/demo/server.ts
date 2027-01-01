/** The demo: the real server code, answering `/api` inside the browser. Nothing a visitor types leaves it. */
import { Db } from '../../server/src/db.ts';
import { GearController, GearService, PlacesController } from '../../server/src/gear.ts';
import { ModelService } from '../../server/src/model.service.ts';
import { TripsController, TripsService } from '../../server/src/trips.ts';
import { WishesController } from '../../server/src/wishes.ts';
import { answer } from './platform.ts';
import { seed } from './seed.ts';

// Set when the seed is complete, so a tab that was closed halfway starts over.
const SEEDED = 'demo-seeded';
const fresh = !sessionStorage.getItem(SEEDED);
if (fresh) sessionStorage.clear();

const db = new Db();
const gear = new GearService(db);
const model = new ModelService();
const controllers = [
  new GearController(gear),
  new PlacesController(db, gear),
  new TripsController(new TripsService(db, gear, model), model),
  new WishesController(db),
];

const network = globalThis.fetch;
globalThis.fetch = (input, init) =>
  typeof input === 'string' && input.startsWith('/api/')
    ? answer(
        controllers,
        init?.method ?? 'GET',
        input.slice('/api/'.length),
        init?.body ? JSON.parse(String(init.body)) : undefined,
      )
    : network(input, init);

if (fresh) {
  await seed();
  sessionStorage.setItem(SEEDED, 'yes');
}
