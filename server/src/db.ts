import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PLACE_COLORS } from './lists.js';
import { ROOT } from './root.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS gear (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  priceCentavos INTEGER,
  purchaseDate TEXT,
  serialNumber TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  placeId INTEGER REFERENCES places(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  startDate TEXT NOT NULL,
  plan TEXT NOT NULL,
  source TEXT NOT NULL,
  summary TEXT NOT NULL,
  checks TEXT NOT NULL,
  leftBehind TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS trip_items (
  tripId INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  gearId INTEGER NOT NULL REFERENCES gear(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  packed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tripId, gearId)
) STRICT;

CREATE TABLE IF NOT EXISTS shutter_readings (
  id INTEGER PRIMARY KEY,
  gearId INTEGER NOT NULL REFERENCES gear(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  count INTEGER NOT NULL,
  UNIQUE (gearId, date)
) STRICT;

CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  priceCentavos INTEGER NOT NULL,
  startCentavos INTEGER NOT NULL,
  targetDate TEXT,
  notes TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS savings (
  id INTEGER PRIMARY KEY,
  wishId INTEGER NOT NULL REFERENCES wishes(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  centavos INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS movements (
  id INTEGER PRIMARY KEY,
  gearId INTEGER NOT NULL REFERENCES gear(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,
  placeId INTEGER,
  code TEXT,
  place TEXT,
  body TEXT,
  tripId INTEGER,
  trip TEXT
) STRICT;
`;

/** Not in SCHEMA, so that databases made by an earlier version get them too. */
const LATER_COLUMNS = [
  ['gear', 'bodyId', 'INTEGER REFERENCES gear(id) ON DELETE SET NULL'],
  ['gear', 'shutterLife', 'INTEGER'],
  ['gear', 'cable', "TEXT NOT NULL DEFAULT ''"],
  ['places', 'color', "TEXT NOT NULL DEFAULT ''"],
  ['trips', 'gearKey', "TEXT NOT NULL DEFAULT ''"],
  ['trips', 'takenOff', "TEXT NOT NULL DEFAULT '[]'"],
  ['gear', 'status', "TEXT NOT NULL DEFAULT 'use'"],
  ['gear', 'retiredOn', 'TEXT'],
  ['trips', 'cables', "TEXT NOT NULL DEFAULT '[]'"],
  ['gear', 'weightGrams', 'INTEGER'],
  ['gear', 'weightSource', "TEXT NOT NULL DEFAULT 'weighed'"],
  ['gear', 'protection', "TEXT NOT NULL DEFAULT 'unknown'"],
  ['gear', 'ipRating', "TEXT NOT NULL DEFAULT ''"],
  ['gear', 'ratedDepthM', 'REAL'],
  ['gear', 'protectionNote', "TEXT NOT NULL DEFAULT ''"],
];

@Injectable()
export class Db implements OnApplicationShutdown {
  private readonly sqlite: DatabaseSync;

  constructor() {
    const file = process.env.GEARCHECK_DB ?? 'data/gearcheck.db';
    const path = file === ':memory:' ? file : resolve(ROOT, file);
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.sqlite = new DatabaseSync(path);
    this.sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.sqlite.exec(SCHEMA);
    this.transaction(() => {
      for (const [table, column, type] of LATER_COLUMNS) {
        const columns = this.all<{ name: string }>(`PRAGMA table_info(${table})`);
        if (!columns.some((c) => c.name === column))
          this.sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      }
      this.all<{ id: number; color: string }>('SELECT id, color FROM places ORDER BY id').forEach(
        ({ id, color }, i) => {
          if (!color)
            this.run(
              'UPDATE places SET color = ? WHERE id = ?',
              PLACE_COLORS[i % PLACE_COLORS.length],
              id,
            );
        },
      );
    });
  }

  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.sqlite.prepare(sql).all(...params) as T[];
  }

  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.sqlite.prepare(sql).get(...params) as T | undefined;
  }

  run(sql: string, ...params: (string | number | null)[]) {
    const { changes, lastInsertRowid } = this.sqlite.prepare(sql).run(...params);
    return { changes: Number(changes), id: Number(lastInsertRowid) };
  }

  transaction<T>(work: () => T): T {
    this.sqlite.exec('BEGIN');
    try {
      const result = work();
      this.sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  onApplicationShutdown() {
    this.sqlite.close();
  }
}
