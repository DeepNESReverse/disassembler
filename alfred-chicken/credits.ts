/**
 * Alfred Chicken — the staff text read STATICALLY from the cartridge (no run: the ending was not reached).
 *
 * The list is in PRG $17D0A (UNROM bank 5 at $8000 → $BD0A; code at $AC73 in bank 4 loads the pointer $BD0A
 * into $C2/$C3): records `col, text (ASCII, ':'='.', '@'=':'), $00, $FF`. Not checked against a nametable —
 * see credits/NOTES.md for why the ending could not be started.
 *   node --experimental-strip-types --no-warnings credits.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { romFile } from './libs/kit/src/rom.ts';

const prg = romFile().subarray(16);
const seg = Buffer.from(prg.subarray(0x17d0a, 0x17ff0)).toString('latin1');
const lines: string[] = [];
for (const m of seg.matchAll(/[\x01-\x1f]([\x20-\x5f]+)\x00\xff/g)) lines.push(m[1].replace(/:/g, '.').replace(/@/g, ':'));

// A role heading ends with ':' (or is a single heading line); the lines under it are its names.
const roles: { role: string; names: string[] }[] = [];
for (const l of lines) {
  if (l.endsWith(':') || ['CAST', 'SPECIAL THANKS', 'ORIGINAL  GAME', 'NES  VERSION', 'DEDICATED TO'].includes(l)) roles.push({ role: l.replace(/:$/, ''), names: [] });
  else roles.at(-1)?.names.push(l);
}
mkdirSync('credits', { recursive: true });
const composer = roles.find((r) => /MUSIC/.test(r.role))?.names ?? null;
writeFileSync(
  'credits/credits.json',
  JSON.stringify({ game: 'alfred-chicken', gaveUp: true, method: 'static read of the ROM list at PRG $17D0A; the ending was not started (see NOTES.md)', read: 'rom (not checked on screen)', pages: [], lines, roles, composer }, null, 2) + '\n',
);
console.log(lines.join('\n'), '\ncomposer:', composer);
