import {
  BadRequestException,
  Body,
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
} from '@nestjs/common';
import { Db } from './db.js';
import { GearService } from './gear.js';
import { kitGaps, rulesList } from './kit.js';
import { ModelService } from './model.service.js';
import { AddItemInput, PackedInput, TripInput, type PackingList } from './schemas.js';

interface TripRow {
  id: number;
  name: string;
  startDate: string;
  plan: string;
  source: PackingList['source'];
  summary: string;
  checks: string;
  leftBehind: string;
}

interface ItemRow {
  tripId: number;
  gearId: number;
  reason: string;
  packed: number;
}

@Injectable()
export class TripsService {
  constructor(
    private readonly db: Db,
    private readonly gear: GearService,
    private readonly model: ModelService,
  ) {}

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
    const list = await this.makeList(input);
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

  /** Replaces the list. Items that stay on it keep their packed tick. */
  async remake(id: number) {
    const list = await this.makeList(this.find(id).plan);
    this.db.transaction(() => {
      const packed = this.db.all<ItemRow>(
        'SELECT * FROM trip_items WHERE tripId = ? AND packed = 1',
        id,
      );
      this.db.run('DELETE FROM trip_items WHERE tripId = ?', id);
      this.saveList(id, list);
      for (const { gearId } of packed) this.setPacked(id, gearId, true);
    });
    return this.find(id);
  }

  remove(id: number) {
    this.db.run('DELETE FROM trips WHERE id = ?', id);
  }

  addItem(id: number, { gearId, reason, packed }: AddItemInput) {
    this.find(id);
    this.gear.find(gearId);
    this.db.run(
      'INSERT INTO trip_items (tripId, gearId, reason, packed) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING',
      id,
      gearId,
      reason,
      Number(packed),
    );
    return this.find(id);
  }

  setItem(id: number, gearId: number, packed: boolean) {
    if (!this.setPacked(id, gearId, packed))
      throw new NotFoundException('This item is no longer on the list.');
    return this.find(id);
  }

  removeItem(id: number, gearId: number) {
    this.db.run('DELETE FROM trip_items WHERE tripId = ? AND gearId = ?', id, gearId);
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

  private async makeList(input: TripInput): Promise<PackingList> {
    const gear = this.gear.list();
    if (!gear.length) throw new BadRequestException('Add your gear first, then plan a trip.');
    return (await this.model.list(gear, input)) ?? rulesList(gear, input);
  }

  private saveList(id: number, list: PackingList) {
    // Gear can be deleted while the model is thinking.
    const known = new Set(this.gear.list().map((g) => g.id));
    this.db.run(
      'UPDATE trips SET source = ?, summary = ?, checks = ?, leftBehind = ? WHERE id = ?',
      list.source,
      list.summary,
      JSON.stringify(list.checks),
      JSON.stringify(list.leave),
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
    const all = this.gear.list();
    const listed = new Set(items.map((i) => i.gearId));
    const leftBehind = (JSON.parse(trip.leftBehind) as PackingList['leave']).filter(
      ({ id }) => !listed.has(id) && all.some((g) => g.id === id),
    );
    return {
      id: trip.id,
      name: trip.name,
      startDate: trip.startDate,
      plan: JSON.parse(trip.plan) as TripInput,
      source: trip.source,
      summary: trip.summary,
      checks: JSON.parse(trip.checks) as string[],
      gaps: kitGaps(
        all.filter((g) => listed.has(g.id)),
        all,
      ),
      leftBehind: leftBehind.map(({ id, reason }) => ({ gearId: id, reason })),
      items: items.map(({ gearId, reason, packed }) => ({
        gearId,
        reason,
        packed: Boolean(packed),
      })),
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
