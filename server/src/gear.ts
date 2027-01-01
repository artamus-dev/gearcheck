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
} from '@nestjs/common';
import { brandName, readGearCsv } from './csv.js';
import { Db } from './db.js';
import { attachProblem, hasShutter } from './kit.js';
import { CABLES, categoryKey, isOwned } from './lists.js';
import { isOut, lastKnownByItem, type Movement } from './movements.js';
import {
  GearInput,
  ImportInput,
  MoveInput,
  PlaceInput,
  ReadingInput,
  SeenInput,
  SpecsInput,
  StatusInput,
  type Gear,
  type Place,
} from './schemas.js';
import { readingProblem, type Reading } from './shutter.js';

const SPECS = [
  'weightGrams',
  'weightSource',
  'protection',
  'ipRating',
  'ratedDepthM',
  'protectionNote',
] as const;

const COLUMNS = [
  'name',
  'brand',
  'category',
  'priceCentavos',
  'purchaseDate',
  'serialNumber',
  'condition',
  'notes',
  'cable',
  'placeId',
  'bodyId',
  'shutterLife',
  ...SPECS,
] as const;

/** An item stored with a camera reports the camera's place. */
const SELECT = `SELECT g.id, ${COLUMNS.filter((c) => c !== 'placeId')
  .map((c) => `g.${c}`)
  .join(', ')}, g.status, g.retiredOn, COALESCE(b.placeId, g.placeId) AS placeId
  FROM gear g LEFT JOIN gear b ON b.id = g.bodyId`;

const sameItem = (g: GearInput) =>
  JSON.stringify([g.name.toLowerCase(), g.brand.toLowerCase(), g.purchaseDate, g.priceCentavos]);

/** Only what is waterproof has a depth. */
const withDepth = <T extends GearInput>(g: T): T =>
  g.protection === 'waterproof' ? g : { ...g, ratedDepthM: null };

@Injectable()
export class GearService {
  constructor(private readonly db: Db) {
    // A database from before moves were tracked: note where things are now, as the first line.
    if (!this.db.get('SELECT 1 FROM movements'))
      this.db.transaction(() => {
        for (const g of this.list())
          if (g.placeId !== null || g.bodyId !== null) this.log(g, 'start');
      });
  }

  list(): Gear[] {
    return this.db.all<Gear>(`${SELECT} ORDER BY g.purchaseDate DESC, g.id DESC`);
  }

  /** Without what is retired. */
  owned(): Gear[] {
    return this.list().filter(isOwned);
  }

  create(input: GearInput): Gear {
    return this.track(() => this.find(this.insert(this.tidy(input)).id));
  }

  update(id: number, input: GearInput): Gear {
    const { status } = this.find(id);
    // The item's own old spelling must not win, or "sony" could never be corrected to "Sony".
    const row = this.tidy(input, id);
    if (status === 'retired') row.placeId = row.bodyId = null;
    this.checkStorage([{ ...row, id }], row);
    if (row.category !== 'camera' && this.list().some((g) => g.bodyId === id))
      throw new ConflictException(
        'Other items are stored with this camera. Move them before you change its category.',
      );
    return this.track(() => {
      this.db.run(
        `UPDATE gear SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
        ...COLUMNS.map((c) => row[c]),
        id,
      );
      return this.find(id);
    });
  }

  remove(id: number) {
    this.track(() => {
      this.emptyOut(this.find(id));
      this.db.run('DELETE FROM gear WHERE id = ?', id);
    });
  }

  setStatus({ gearIds, status, date }: StatusInput) {
    this.track(() => {
      for (const id of new Set(gearIds)) {
        const item = this.find(id);
        if (item.status === status) continue;
        this.db.run('UPDATE gear SET status = ?, retiredOn = NULL WHERE id = ?', status, id);
        if (status !== 'retired') continue;
        this.emptyOut(item);
        this.db.run(
          'UPDATE gear SET retiredOn = ?, placeId = NULL, bodyId = NULL WHERE id = ?',
          date,
          id,
        );
      }
    });
  }

  /** For agents: fills in weight and protection, and leaves everything else alone. All items or none. */
  setSpecs({ items }: SpecsInput): Gear[] {
    return this.db.transaction(() =>
      items.map(({ id, ...changes }) => {
        const item = this.find(id);
        if (changes.weightGrams !== undefined) changes.weightSource ??= 'looked-up';
        if (
          item.weightGrams !== null &&
          item.weightSource === 'weighed' &&
          changes.weightSource === 'looked-up'
        )
          throw new ConflictException(
            `The owner set the weight of ${item.name} (id ${id}). A looked-up weight cannot replace it.`,
          );
        const row = withDepth({ ...item, ...changes });
        this.db.run(
          `UPDATE gear SET ${SPECS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
          ...SPECS.map((c) => row[c]),
          id,
        );
        return this.find(id);
      }),
    );
  }

  /** What is stored with a camera that goes away stays behind in the camera's place. */
  private emptyOut({ id, placeId }: Gear) {
    this.db.run('UPDATE gear SET placeId = ?, bodyId = NULL WHERE bodyId = ?', placeId, id);
  }

  move({ gearIds, placeId, bodyId }: MoveInput) {
    const ids = new Set(gearIds);
    const items = this.owned().filter((g) => ids.has(g.id));
    this.checkStorage(items, { placeId, bodyId });
    this.track(() => {
      for (const g of items) {
        // Moved together with its camera, so it stays with the camera.
        if (bodyId === null && g.bodyId !== null && ids.has(g.bodyId)) continue;
        this.db.run(
          'UPDATE gear SET placeId = ?, bodyId = ? WHERE id = ?',
          bodyId === null ? placeId : null,
          bodyId,
          g.id,
        );
      }
    });
  }

  /** Adds the valid rows. Rows already in the inventory are skipped, so importing twice is safe. */
  import(csv: string) {
    const { rows, errors } = readGearCsv(csv, this.used('category'));
    const already = new Map<string, number>();
    for (const g of this.list()) already.set(sameItem(g), (already.get(sameItem(g)) ?? 0) + 1);
    let added = 0;
    this.track(() => {
      for (const row of rows) {
        const gear = this.tidy(row);
        const copies = already.get(sameItem(gear)) ?? 0;
        if (copies) {
          already.set(sameItem(gear), copies - 1);
          continue;
        }
        this.insert(gear);
        added++;
      }
    });
    return { added, skipped: rows.length - added, errors };
  }

  find(id: number): Gear {
    const gear = this.db.get<Gear>(`${SELECT} WHERE g.id = ?`, id);
    if (!gear) throw new NotFoundException('This item no longer exists.');
    return gear;
  }

  movements(): Movement[] {
    return this.db.all<Movement>('SELECT * FROM movements ORDER BY id DESC');
  }

  /**
   * Runs a change in a transaction, then logs every item whose place or camera is different.
   * Comparing before and after also catches items that move along with a camera or lose a deleted place.
   */
  track<T>(change: () => T): T {
    return this.db.transaction(() => {
      const before = new Map(this.list().map((g) => [g.id, g]));
      const result = change();
      for (const g of this.list()) {
        const old = before.get(g.id);
        const { placeId, bodyId } = old ?? { placeId: null, bodyId: null };
        if (!isOwned(g)) {
          if (old && isOwned(old)) this.log(g, 'retired');
        } else if (g.placeId !== placeId || g.bodyId !== bodyId) this.log(g, 'moved');
      }
      return result;
    });
  }

  /** The owner has these items in hand: back from the trip they were packed for, or in their place. */
  seen({ gearIds }: SeenInput) {
    const known = lastKnownByItem(this.movements());
    this.db.transaction(() => {
      for (const id of new Set(gearIds)) {
        const g = this.find(id);
        const last = known.get(id);
        if (last && isOut(last)) this.log(g, 'back', { id: last.tripId, name: last.trip });
        else if (g.placeId !== null || g.bodyId !== null) this.log(g, 'seen');
        else throw new BadRequestException(`Give ${g.name} a place first.`);
      }
    });
  }

  /** Items stored with a camera leave with it, even when the list does not name them. */
  packed(gearId: number, trip: { id: number; name: string }, listed: number[], packed: boolean) {
    const known = lastKnownByItem(this.movements());
    const leaving = this.list().filter(
      (g) => g.id === gearId || (g.bodyId === gearId && !listed.includes(g.id)),
    );
    for (const g of leaving) {
      const last = known.get(g.id);
      if (!packed)
        this.db.run(
          "DELETE FROM movements WHERE gearId = ? AND tripId = ? AND kind = 'packed'",
          g.id,
          trip.id,
        );
      else if (!isOut(last) || last!.tripId !== trip.id) this.log(g, 'packed', trip);
    }
  }

  private log(
    g: Gear,
    kind: Movement['kind'],
    trip: { id: number | null; name: string | null } = { id: null, name: null },
  ) {
    const away = kind === 'packed';
    const place = this.db.get<Place>('SELECT * FROM places WHERE id = ?', g.placeId);
    const body = this.db.get<Gear>('SELECT * FROM gear WHERE id = ?', g.bodyId);
    this.db.run(
      `INSERT INTO movements (gearId, at, kind, placeId, code, place, body, tripId, trip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      g.id,
      new Date().toISOString(),
      kind,
      (!away && place?.id) || null,
      (!away && place?.code) || null,
      (!away && place?.name) || null,
      (!away && body?.name) || null,
      trip.id,
      trip.name,
    );
  }

  readings(): Reading[] {
    return this.db.all<Reading>('SELECT * FROM shutter_readings ORDER BY date DESC');
  }

  /** One reading a day: a second one on the same date corrects the first. */
  addReading(gearId: number, { date, count }: ReadingInput) {
    const camera = this.find(gearId);
    if (!hasShutter(camera))
      throw new BadRequestException('Only camera bodies have a shutter count.');
    // The owner's clock can be up to a day ahead of the server's.
    if (Date.parse(date) > Date.now() + 86_400_000)
      throw new BadRequestException('That date has not come yet.');
    const problem = readingProblem(
      this.readings().filter((r) => r.gearId === gearId),
      { date, count },
    );
    if (problem) throw new ConflictException(problem);
    this.db.run(
      `INSERT INTO shutter_readings (gearId, date, count) VALUES (?, ?, ?)
       ON CONFLICT (gearId, date) DO UPDATE SET count = excluded.count`,
      gearId,
      date,
      count,
    );
  }

  removeReading(id: number) {
    this.db.run('DELETE FROM shutter_readings WHERE id = ?', id);
  }

  private used(column: 'brand' | 'category' | 'cable', exceptId = 0) {
    return this.db
      .all<{ value: string }>(
        `SELECT DISTINCT ${column} AS value FROM gear WHERE id <> ?`,
        exceptId,
      )
      .map((r) => r.value);
  }

  private tidy(input: GearInput, exceptId = 0): GearInput {
    const cables = [...CABLES, ...this.used('cable', exceptId)];
    return {
      ...withDepth(input),
      brand: brandName(input.brand, this.used('brand', exceptId)),
      category: categoryKey(input.category, this.used('category', exceptId)),
      cable: cables.find((c) => c.toLowerCase() === input.cable.toLowerCase()) ?? input.cable,
      placeId: input.bodyId === null ? input.placeId : null,
    };
  }

  private insert(row: GearInput) {
    this.checkStorage([row], row);
    return this.db.run(
      `INSERT INTO gear (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`,
      ...COLUMNS.map((c) => row[c]),
    );
  }

  private checkStorage(
    items: (Pick<Gear, 'category'> & { id?: number })[],
    { placeId, bodyId }: Pick<Gear, 'placeId' | 'bodyId'>,
  ) {
    if (bodyId !== null) {
      const body = this.find(bodyId);
      const problem = isOwned(body) ? attachProblem(items, body, this.list()) : 'is retired';
      if (problem) throw new ConflictException(`${body.name} ${problem}.`);
    } else if (placeId !== null && !this.db.get('SELECT 1 FROM places WHERE id = ?', placeId))
      throw new NotFoundException('That place no longer exists.');
  }
}

@Controller('gear')
export class GearController {
  constructor(private readonly gear: GearService) {}

  @Get() list() {
    return this.gear.list();
  }
  @Post() create(@Body({ schema: GearInput }) body: GearInput) {
    return this.gear.create(body);
  }
  @Post('import') @HttpCode(200) import(@Body({ schema: ImportInput }) body: ImportInput) {
    return this.gear.import(body.csv);
  }
  @Post('move') @HttpCode(204) move(@Body({ schema: MoveInput }) body: MoveInput) {
    this.gear.move(body);
  }
  @Get('movements') movements() {
    return this.gear.movements();
  }
  @Post('status') @HttpCode(204) setStatus(@Body({ schema: StatusInput }) body: StatusInput) {
    this.gear.setStatus(body);
  }
  @Post('seen') @HttpCode(204) seen(@Body({ schema: SeenInput }) body: SeenInput) {
    this.gear.seen(body);
  }
  @Get('shutter') readings() {
    return this.gear.readings();
  }
  @Post(':id/shutter') @HttpCode(204) addReading(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: ReadingInput }) body: ReadingInput,
  ) {
    this.gear.addReading(id, body);
  }
  @Delete('shutter/:id') @HttpCode(204) removeReading(@Param('id', ParseIntPipe) id: number) {
    this.gear.removeReading(id);
  }
  @Put(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: GearInput }) body: GearInput,
  ) {
    return this.gear.update(id, body);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.gear.remove(id);
  }
}

@Controller('places')
export class PlacesController {
  constructor(
    private readonly db: Db,
    private readonly gear: GearService,
  ) {}

  @Get() list() {
    return this.db.all<Place>('SELECT * FROM places ORDER BY name COLLATE NOCASE');
  }
  @Post() create(@Body({ schema: PlaceInput }) { name, code, color }: PlaceInput): Place {
    this.checkCode(code);
    const { id } = this.db.run(
      'INSERT INTO places (name, code, color) VALUES (?, ?, ?)',
      name,
      code,
      color,
    );
    return { id, name, code, color };
  }
  @Put(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: PlaceInput }) { name, code, color }: PlaceInput,
  ): Place {
    this.checkCode(code, id);
    const { changes } = this.db.run(
      'UPDATE places SET name = ?, code = ?, color = ? WHERE id = ?',
      name,
      code,
      color,
      id,
    );
    if (!changes) throw new NotFoundException('This place no longer exists.');
    return { id, name, code, color };
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.gear.track(() => this.db.run('DELETE FROM places WHERE id = ?', id));
  }

  private checkCode(code: string, except = 0) {
    const taken = this.db.get<Place>(
      'SELECT * FROM places WHERE code = ? AND id <> ?',
      code,
      except,
    );
    if (taken) throw new ConflictException(`${code} is already the code for ${taken.name}.`);
  }
}
