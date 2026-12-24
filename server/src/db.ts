import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
`;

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
