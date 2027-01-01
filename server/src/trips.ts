import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Db } from './db.js';
import { GearService } from './gear.js';
import { cablesFor, kitGaps, rulesList, waterWarnings, weightCheck } from './kit.js';
import { gearKey, ModelService } from './model.service.js';
import {
  ADDED_BY_OWNER,
  AddItemInput,
  PackedInput,
  TripInput,
  type PackingList,
} from './schemas.js';

/** `gearKey` tells which state of the inventory the list was chosen from. */
type MadeList = PackingList & { gearKey: string };

interface TripRow {
  id: number;
  name: string;
  startDate: string;
  plan: string;
  source: PackingList['source'];
  summary: string;
  checks: string;
  leftBehind: string;
  cables: string;
  gearKey: string;
  /** Ids the owner took off the list, so an update does not put them back. */
  takenOff: string;
}

interface ItemRow {
  tripId: number;
  gearId: number;
  reason: string;
  packed: number;
}

const hasEnded = (trip: { startDate: string; plan: TripInput }) =>
  Date.parse(trip.startDate) + trip.plan.days * 86_400_000 < Date.now();

@Injectable()
export class TripsService {
  constructor(
    private readonly db: Db,
    private readonly gear: GearService,
    private readonly model: ModelService,
  ) {
    // Lists made before changes were tracked count as up to date.
    this.db.run("UPDATE trips SET gearKey = ? WHERE gearKey = ''", gearKey(this.gear.owned()));
  }

  list() {
    const items = this.db.all<ItemRow>('SELECT * FROM trip_items');
    return this.db.all<TripRow>('SELECT * FROM trips ORDER BY startDate, id').map((trip) =>
      this.present(
        trip,
        items.filter((i) => i.tripId === trip.id),
      ),
    );
  }

  find(id: number) {
    const trip = this.db.get<TripRow>('SELECT * FROM trips WHERE id = ?', id);
    if (!trip) throw new NotFoundException('This trip no longer exists.');
    return this.present(
      trip,
      this.db.all<ItemRow>('SELECT * FROM trip_items WHERE tripId = ?', id),
    );
  }

  async create(input: TripInput) {
    return this.save(input, await this.makeList(input));
  }

  /** Saves a list someone else chose, such as the owner's AI agent. */
  createFrom(input: TripInput, list: PackingList) {
    const owned = this.gear.owned();
    const ids = [...list.pack, ...list.leave].map((i) => i.id);
    const wrong = ids.filter((id, i) => ids.indexOf(id) !== i || !owned.some((g) => g.id === id));
    if (wrong.length)
      throw new BadRequestException(
        `Not owned, or named more than once: id ${[...new Set(wrong)].join(', ')}.`,
      );
    return this.save(input, { ...list, gearKey: gearKey(owned) });
  }

  private save(input: TripInput, list: MadeList) {
    const id = this.db.transaction(() => {
      const trip = this.db.run(
        `INSERT INTO trips (name, startDate, plan, source, summary, checks, leftBehind)
         VALUES (?, ?, ?, '', '', '', '')`,
        input.name,
        input.startDate,
        JSON.stringify(input),
      );
      this.saveList(trip.id, list);
      return trip.id;
    });
    return this.find(id);
  }

  /** Starts the list over. Items that stay on it keep their packed tick. */
  async remake(id: number) {
    const list = await this.makeList(this.find(id).plan);
    this.replace(id, () => list);
    this.db.run("UPDATE trips SET takenOff = '[]' WHERE id = ?", id);
    return this.find(id);
  }

  /** Brings the list up to date with the gear, and keeps what the owner packed, added or took off. */
  async refresh(id: number) {
    const { plan, source } = this.find(id);
    if (source === 'agent')
      throw new ConflictException('Your AI agent chose this list. Ask it for a new one.');
    const list = await this.makeList(plan);
    if (list.source === 'rules' && this.model.info())
      throw new ServiceUnavailableException(
        'The language model did not answer, so this list is not updated. Try again in a while.',
      );
    this.replace(id, (now, takenOff) => {
      const kept = new Map(
        now
          .filter((i) => i.packed || i.reason === ADDED_BY_OWNER)
          .map(({ gearId, reason }) => [gearId, { id: gearId, reason }]),
      );
      const fresh = list.pack.filter((i) => !kept.has(i.id) && !takenOff.includes(i.id));
      return { ...list, pack: [...kept.values(), ...fresh] };
    });
    return this.find(id);
  }

  /** The owner looked at the changes and wants the list as it is. */
  keep(id: number) {
    this.db.run('UPDATE trips SET gearKey = ? WHERE id = ?', gearKey(this.gear.owned()), id);
    return this.find(id);
  }

  private replace(id: number, choose: (now: ItemRow[], takenOff: number[]) => MadeList) {
    this.db.transaction(() => {
      this.find(id);
      const now = this.db.all<ItemRow>('SELECT * FROM trip_items WHERE tripId = ?', id);
      const list = choose(now, this.takenOff(id));
      this.db.run('DELETE FROM trip_items WHERE tripId = ?', id);
      this.saveList(id, list);
      for (const { gearId, packed } of now) if (packed) this.setPacked(id, gearId, true);
    });
  }

  private takenOff(id: number) {
    const trip = this.db.get<TripRow>('SELECT * FROM trips WHERE id = ?', id);
    return trip ? (JSON.parse(trip.takenOff) as number[]) : [];
  }

  private setTakenOff(id: number, gearId: number, off: boolean) {
    const others = this.takenOff(id).filter((x) => x !== gearId);
    this.db.run(
      'UPDATE trips SET takenOff = ? WHERE id = ?',
      JSON.stringify(off ? [...others, gearId] : others),
      id,
    );
  }

  remove(id: number) {
    this.db.transaction(() => {
      // Nothing left the house for a trip that never started. After that, the trail may still matter.
      this.db.run(
        `DELETE FROM movements WHERE kind = 'packed' AND tripId IN
           (SELECT id FROM trips WHERE id = ? AND startDate > ?)`,
        id,
        new Date().toISOString().slice(0, 10),
      );
      this.db.run('DELETE FROM trips WHERE id = ?', id);
    });
  }

  addItem(id: number, { gearId, reason, packed }: AddItemInput) {
    this.find(id);
    const { name, status } = this.gear.find(gearId);
    if (status === 'retired') throw new BadRequestException(`${name} is retired.`);
    this.db.run(
      'INSERT INTO trip_items (tripId, gearId, reason, packed) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING',
      id,
      gearId,
      reason,
      Number(packed),
    );
    this.setTakenOff(id, gearId, false);
    if (packed) this.logPacked(id, gearId, true);
    return this.find(id);
  }

  setItem(id: number, gearId: number, packed: boolean) {
    if (!this.setPacked(id, gearId, packed))
      throw new NotFoundException('This item is no longer on the list.');
    this.logPacked(id, gearId, packed);
    return this.find(id);
  }

  private logPacked(id: number, gearId: number, packed: boolean) {
    const trip = this.find(id);
    // Tidying the list of a finished trip must not erase that an item went along.
    if (!packed && hasEnded(trip)) return;
    this.gear.packed(
      gearId,
      trip,
      trip.items.map((i) => i.gearId),
      packed,
    );
  }

  removeItem(id: number, gearId: number) {
    this.logPacked(id, gearId, false);
    this.db.run('DELETE FROM trip_items WHERE tripId = ? AND gearId = ?', id, gearId);
    this.setTakenOff(id, gearId, true);
    return this.find(id);
  }

  private setPacked(id: number, gearId: number, packed: boolean) {
    return this.db.run(
      'UPDATE trip_items SET packed = ? WHERE tripId = ? AND gearId = ?',
      Number(packed),
      id,
      gearId,
    ).changes;
  }

  private async makeList(input: TripInput): Promise<MadeList> {
    const gear = this.gear.owned();
    if (!gear.length) throw new BadRequestException('Add your gear first, then plan a trip.');
    const list = (await this.model.list(gear, input)) ?? rulesList(gear, input);
    return { ...list, gearKey: gearKey(gear) };
  }

  private saveList(id: number, list: MadeList) {
    // Gear can be deleted or retired while the model is thinking.
    const known = new Set(this.gear.owned().map((g) => g.id));
    this.db.run(
      'UPDATE trips SET source = ?, summary = ?, checks = ?, leftBehind = ?, cables = ?, gearKey = ? WHERE id = ?',
      list.source,
      list.summary,
      JSON.stringify(list.checks),
      JSON.stringify(list.leave),
      JSON.stringify(list.cables),
      list.gearKey,
      id,
    );
    for (const { id: gearId, reason } of list.pack.filter((i) => known.has(i.id)))
      this.db.run(
        'INSERT INTO trip_items (tripId, gearId, reason) VALUES (?, ?, ?)',
        id,
        gearId,
        reason,
      );
  }

  private present(trip: TripRow, items: ItemRow[]) {
    const plan = JSON.parse(trip.plan) as TripInput;
    const owned = this.gear.owned();
    // A finished trip still shows what went along. Others drop what is no longer owned.
    const all = hasEnded({ startDate: trip.startDate, plan }) ? this.gear.list() : owned;
    const listed = new Set(items.map((i) => i.gearId));
    const onList = all.filter((g) => listed.has(g.id));
    const advice = JSON.parse(trip.cables) as PackingList['cables'];
    const leftBehind = (JSON.parse(trip.leftBehind) as PackingList['leave']).filter(
      ({ id }) => !listed.has(id) && owned.some((g) => g.id === id),
    );
    return {
      id: trip.id,
      name: trip.name,
      startDate: trip.startDate,
      plan,
      source: trip.source,
      stale: trip.gearKey !== gearKey(owned),
      summary: trip.summary,
      checks: JSON.parse(trip.checks) as string[],
      // The built-in rules and the model write their own rain advice in the checks.
      gaps: [
        ...kitGaps(onList, all),
        ...(trip.source === 'agent' ? waterWarnings(onList, all, plan) : []),
      ],
      weight: plan.weight ? weightCheck(onList, all, plan.weight) : null,
      // The kinds come from the list as it is now, so one the model forgot is still shown.
      cables: cablesFor(onList, all).map((c) => ({
        ...c,
        advice:
          advice.find((a) => a.cable.trim().toLowerCase() === c.cable.toLowerCase())?.advice ?? '',
      })),
      leftBehind: leftBehind.map(({ id, reason }) => ({ gearId: id, reason })),
      items: items
        .filter(({ gearId }) => all.some((g) => g.id === gearId))
        .map(({ gearId, reason, packed }) => ({ gearId, reason, packed: Boolean(packed) })),
    };
  }
}

@Controller('trips')
export class TripsController {
  constructor(
    private readonly trips: TripsService,
    private readonly model: ModelService,
  ) {}

  @Get() list() {
    return this.trips.list();
  }
  @Get('model') modelInfo() {
    return { model: this.model.info() };
  }
  @Get(':id') find(@Param('id', ParseIntPipe) id: number) {
    return this.trips.find(id);
  }
  @Post() create(@Body({ schema: TripInput }) body: TripInput) {
    return this.trips.create(body);
  }
  @Post(':id/remake') @HttpCode(200) remake(@Param('id', ParseIntPipe) id: number) {
    return this.trips.remake(id);
  }
  @Post(':id/refresh') @HttpCode(200) refresh(@Param('id', ParseIntPipe) id: number) {
    return this.trips.refresh(id);
  }
  @Post(':id/keep') @HttpCode(200) keep(@Param('id', ParseIntPipe) id: number) {
    return this.trips.keep(id);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.trips.remove(id);
  }
  @Post(':id/items') addItem(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: AddItemInput }) body: AddItemInput,
  ) {
    return this.trips.addItem(id, body);
  }
  @Put(':id/items/:gearId') setItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('gearId', ParseIntPipe) gearId: number,
    @Body({ schema: PackedInput }) body: PackedInput,
  ) {
    return this.trips.setItem(id, gearId, body.packed);
  }
  @Delete(':id/items/:gearId') removeItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('gearId', ParseIntPipe) gearId: number,
  ) {
    return this.trips.removeItem(id, gearId);
  }
}
