/**
 * §39: which boss frames keep to slot 0's own 1 KB (tiles 00-3F, R2)? For each boss frame every T-800 frame
 * is drawn as it (whole entry copied), the run played to 1 607 (the T-800 on the tanker, drawn right with
 * $08D) and the tiles of the sprites round slot 0 printed.
 *   node --experimental-strip-types --no-warnings src/experiments/skin-tiles.ts
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { entryAt } from './skin-try.ts';

for (const b of [0x08d, 0x095, 0x096, 0x097, 0x099, 0x09a, 0x09b, 0x09c, 0x09d, 0x09e]) {
  const rom = romFile();
  for (let h = 1; h <= 0x1b; h++) rom.copyWithin(entryAt(h), entryAt(b), entryAt(b) + 4);
  const run = new Run(new Machine(rom));
  run.to(1607);
  const r = run.m.ram;
  const x0 = (r[0x427] | (r[0x428] << 8)) - ((r[0xc4] | (r[0xc5] << 8)) + 16);
  const tiles = new Set<number>();
  for (let i = 0; i < 256; i += 4) {
    const y = r[0x200 + i], x = r[0x203 + i];
    if (y < 0xef && y > 40 && Math.abs(x - x0) < 28) tiles.add(r[0x201 + i]);
  }
  const t = [...tiles].sort((p, q) => p - q);
  console.log(`$${b.toString(16)}: ${t.map((v) => v.toString(16)).join(' ')}${t.every((v) => v < 0x40) ? '  — own 1 KB only' : ''}`);
}
