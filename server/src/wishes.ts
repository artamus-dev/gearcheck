import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Db } from './db.js';
import type { Saving } from './saving.js';
import { SavingInput, WishInput, type Wish } from './schemas.js';

const COLUMNS = ['name', 'priceCentavos', 'startCentavos', 'targetDate', 'notes'] as const;

@Controller('wishes')
export class WishesController {
  constructor(private readonly db: Db) {}

  /** The nearest target date first, then wishes without one. */
  @Get() list(): Wish[] {
    const savings = this.db.all<Saving>('SELECT * FROM savings ORDER BY date DESC, id DESC');
    return this.db
      .all<Omit<Wish, 'savings'>>(
        'SELECT * FROM wishes ORDER BY targetDate IS NULL, targetDate, id',
      )
      .map((w) => ({ ...w, savings: savings.filter((s) => s.wishId === w.id) }));
  }
  @Post() @HttpCode(204) create(@Body({ schema: WishInput }) body: WishInput) {
    this.db.run(
      `INSERT INTO wishes (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`,
      ...COLUMNS.map((c) => body[c]),
    );
  }
  @Delete('savings/:id') @HttpCode(204) removeSaving(@Param('id', ParseIntPipe) id: number) {
    this.db.run('DELETE FROM savings WHERE id = ?', id);
  }
  @Put(':id') @HttpCode(204) update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: WishInput }) body: WishInput,
  ) {
    this.find(id);
    this.db.run(
      `UPDATE wishes SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      ...COLUMNS.map((c) => body[c]),
      id,
    );
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.db.run('DELETE FROM wishes WHERE id = ?', id);
  }
  @Post(':id/savings') @HttpCode(204) save(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: SavingInput }) { date, centavos }: SavingInput,
  ) {
    this.find(id);
    this.db.run(
      'INSERT INTO savings (wishId, date, centavos) VALUES (?, ?, ?)',
      id,
      date,
      centavos,
    );
  }

  private find(id: number) {
    if (!this.db.get('SELECT 1 FROM wishes WHERE id = ?', id))
      throw new NotFoundException('This is no longer on your wishlist.');
  }
}
