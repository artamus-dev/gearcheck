import { resolve } from 'node:path';

/** The repository root, from both src/ and dist/. */
export const ROOT = resolve(import.meta.dirname, '../..');
