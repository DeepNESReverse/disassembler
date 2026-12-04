/**
 * Where the cartridge is read from — in place, never copied (game.json `rom`, `<SLUG>_ROM` overrides
 * it: `PREDATOR_ROM=…`, the variable the games had). The ROM never goes into a repo, the site, a
 * state cache or anything public.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { game } from './game.ts';

export function romPath(): string {
  const g = game();
  const env = process.env[`${g.slug.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_ROM`];
  return (env ?? g.rom).replace(/^~(?=\/)/, homedir());
}

export function romFile(): Uint8Array {
  return new Uint8Array(readFileSync(romPath()));
}
