import {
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
import { GearInput, ImportInput, MoveInput, PlaceInput, type Gear, type Place } from './schemas.js';

const COLUMNS = [
  'name',
  'brand',
  'category',
  'priceCentavos',
  'purchaseDate',
  'serialNumber',
  'condition',
  'notes',
  'placeId',
] as const;

const sameItem = (g: GearInput) =>
  JSON.stringify([g.name.toLowerCase(), g.brand.toLowerCase(), g.purchaseDate, g.priceCentavos]);

@Injectable()
export class GearService {
  constructor(private readonly db: Db) {}

  list(): Gear[] {
    return this.db.all<Gear>('SELECT * FROM gear ORDER BY purchaseDate DESC, id DESC');
  }

  create(input: GearInput): Gear {
    const { id } = this.insert(input, this.brands());
    return this.find(id);
  }

  update(id: number, input: GearInput): Gear {
    this.find(id);
    this.checkPlace(input.placeId);
    // The item's own old spelling must not win, or "sony" could never be corrected to "Sony".
    const others = this.db.all<{ brand: string }>(
      'SELECT DISTINCT brand FROM gear WHERE id <> ?',
      id,
    );
    const row = {
      ...input,
      brand: brandName(
        input.brand,
        others.map((r) => r.brand),
      ),
    };
    this.db.run(
      `UPDATE gear SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      ...COLUMNS.map((c) => row[c]),
      id,
    );
    return this.find(id);
  }

  remove(id: number) {
    this.find(id);
    this.db.run('DELETE FROM gear WHERE id = ?', id);
  }

  move({ gearIds, placeId }: MoveInput) {
    this.checkPlace(placeId);
    this.db.transaction(() => {
      for (const id of gearIds)
        this.db.run('UPDATE gear SET placeId = ? WHERE id = ?', placeId, id);
    });
  }

  /** Adds the valid rows. Rows already in the inventory are skipped, so importing twice is safe. */
  import(csv: string) {
    const { rows, errors } = readGearCsv(csv);
    const already = new Map<string, number>();
    for (const g of this.list()) already.set(sameItem(g), (already.get(sameItem(g)) ?? 0) + 1);
    const brands = this.brands();
    let added = 0;
    this.db.transaction(() => {
      for (const row of rows) {
        const gear = { ...row, brand: brandName(row.brand, brands) };
        const copies = already.get(sameItem(gear)) ?? 0;
        if (copies) {
          already.set(sameItem(gear), copies - 1);
          continue;
        }
        this.insert(gear, brands);
        if (!brands.includes(gear.brand)) brands.push(gear.brand);
        added++;
      }
    });
    return { added, skipped: rows.length - added, errors };
  }

  find(id: number): Gear {
    const gear = this.db.get<Gear>('SELECT * FROM gear WHERE id = ?', id);
    if (!gear) throw new NotFoundException('This item no longer exists.');
    return gear;
  }

  private brands() {
    return this.db.all<{ brand: string }>('SELECT DISTINCT brand FROM gear').map((r) => r.brand);
  }

  private insert(input: GearInput, brands: string[]) {
    this.checkPlace(input.placeId);
    const row = { ...input, brand: brandName(input.brand, brands) };
    return this.db.run(
      `INSERT INTO gear (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`,
      ...COLUMNS.map((c) => row[c]),
    );
  }

  private checkPlace(id: number | null) {
    if (id !== null && !this.db.get('SELECT 1 FROM places WHERE id = ?', id))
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
  constructor(private readonly db: Db) {}

  @Get() list() {
    return this.db.all<Place>('SELECT * FROM places ORDER BY name COLLATE NOCASE');
  }
  @Post() create(@Body({ schema: PlaceInput }) { name, code }: PlaceInput): Place {
    this.checkCode(code);
    const { id } = this.db.run('INSERT INTO places (name, code) VALUES (?, ?)', name, code);
    return { id, name, code };
  }
  @Put(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: PlaceInput }) { name, code }: PlaceInput,
  ): Place {
    this.checkCode(code, id);
    const { changes } = this.db.run(
      'UPDATE places SET name = ?, code = ? WHERE id = ?',
      name,
      code,
      id,
    );
    if (!changes) throw new NotFoundException('This place no longer exists.');
    return { id, name, code };
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.db.run('DELETE FROM places WHERE id = ?', id);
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
