/**
 * Stands in for NestJS and Node, so the demo runs the real server code inside the browser. vite.config.ts points
 * `@nestjs/common` and the `node:` modules here. It holds only what the server uses.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import type { z } from 'zod';

// ---- node:sqlite, kept in sessionStorage: it survives a reload and is gone when the tab closes ----

const sqlite3 = await sqlite3InitModule();
type Value = string | number | null;

export class DatabaseSync {
  private readonly db = new sqlite3.oo1.JsStorageDb('session');

  exec(sql: string) {
    this.db.exec(sql);
  }
  prepare(sql: string) {
    const bind = (params: Value[]) => (params.length ? params : undefined);
    return {
      all: (...params: Value[]) => this.db.selectObjects(sql, bind(params)),
      get: (...params: Value[]) => this.db.selectObject(sql, bind(params)),
      run: (...params: Value[]) => {
        this.db.exec({ sql, bind: bind(params) });
        return {
          changes: this.db.changes(),
          lastInsertRowid: sqlite3.capi.sqlite3_last_insert_rowid(this.db),
        };
      },
    };
  }
  close() {
    this.db.close();
  }
}

// ---- The rest of Node. There are no files, and a hash is only compared, so the text itself will do. ----

export const mkdirSync = () => {};
export const dirname = () => '';
export const resolve = () => '';
export const createHash = () => ({ update: (text: string) => ({ digest: () => text }) });

// ---- @nestjs/common ----

interface Call {
  params: Record<string, string>;
  body: unknown;
}
interface Controlled {
  routes?: { method: string; path: string; name: string }[];
  args?: Record<string, ((call: Call) => unknown)[]>;
}

const fail = (status: number) =>
  class extends Error {
    readonly status = status;
    constructor(readonly answer: string | string[]) {
      super(String(answer));
    }
  };
export const BadRequestException = fail(400);
export const NotFoundException = fail(404);
export const ConflictException = fail(409);
export const ServiceUnavailableException = fail(503);

export const Injectable = () => () => {};
export const HttpCode = () => () => {};
export class Logger {
  log() {}
  warn() {}
}

export const Controller = (path: string) => (controller: { prefix?: string }) => {
  controller.prefix = path;
};
const route =
  (method: string) =>
  (path = '') =>
  (target: Controlled, name: string) => {
    (target.routes ??= []).push({ method, path, name });
  };
export const Get = route('GET');
export const Post = route('POST');
export const Put = route('PUT');
export const Delete = route('DELETE');

const argument =
  (read: (call: Call) => unknown) => (target: Controlled, name: string, i: number) => {
    ((target.args ??= {})[name] ??= [])[i] = read;
  };
export const ParseIntPipe = (text: string) => {
  if (!/^-?\d+$/.test(text)) throw new BadRequestException('This address has no valid number.');
  return Number(text);
};
export const Param = (name: string, pipe: (text: string) => unknown) =>
  argument(({ params }) => pipe(params[name]));
export const Body = ({ schema }: { schema: z.ZodType }) =>
  argument(({ body }) => {
    const { data, error } = schema.safeParse(body);
    if (error)
      throw new BadRequestException(
        error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ` : '') + i.message),
      );
    return data;
  });

/** Answers a request as the server would. The first route that matches wins, as in NestJS. */
export async function answer(
  controllers: object[],
  method: string,
  path: string,
  body: unknown,
): Promise<Response> {
  for (const controller of controllers) {
    const { routes = [], args = {} } = controller as Controlled;
    const { prefix } = controller.constructor as { prefix?: string };
    for (const r of routes) {
      const pattern = [prefix, r.path]
        .filter(Boolean)
        .join('/')
        .replace(/:(\w+)/g, '(?<$1>[^/]+)');
      const match = r.method === method && path.match(new RegExp(`^${pattern}$`));
      if (!match) continue;
      try {
        const call = { params: match.groups ?? {}, body };
        const values = (args[r.name] ?? []).map((read) => read(call));
        const result = await (controller as Record<string, Function>)[r.name](...values);
        return result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
      } catch (error) {
        const { status = 500, answer: message } = error as { status?: number; answer?: unknown };
        if (!message) console.error(error);
        return Response.json({ message: message ?? 'Internal server error' }, { status });
      }
    }
  }
  return Response.json({ message: 'Not found' }, { status: 404 });
}
