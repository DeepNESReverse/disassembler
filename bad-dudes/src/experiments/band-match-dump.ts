/**
 * band-match.ts on the snapshots of nt-dump.ts (fast): each tile column of nametables 0-1, its tile
 * rows `from`-`to`, matched against the tile columns of every screen of level n's list taken from
 * its block row `skip` (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/band-match-dump.ts <frame> <level> <from> <to> <skip> [screens]
 */
import { readFileSync } from 'node:fs';
import { prg, screenOf } from '../level.ts';
import { NT_DUMP } from './nt-dump.ts';

const [f, n, from, to, skip, count = 16] = process.argv.slice(2).map(Number);
const d = readFileSync(`runs/nt/${f}.bin`);
const word = (o: number) => prg[o] | (prg[o + 1] << 8);
const bank = [0x4000, 0x4000, 0x6000, 0x6000, 0x8000, 0x8000, 0xa000][n];
const tileTable = bank + word(0x0e000 + (0xad38 + 8 * n - 0xa000)) - 0x8000;
const tile = (at: number, tx: number, ty: number) => prg[tileTable + 4 * prg[at + ((ty >> 1) + skip) * 16 + (tx >> 1)] + ((ty & 1) << 1) + (tx & 1)];
const out: string[] = [];
for (const t of [0, 1]) {
  for (let col = 0; col < 32; col++) {
    const got = Array.from({ length: to - from + 1 }, (_, r) => d[t * 0x400 + (from + r) * 32 + col]);
    const hits: string[] = [];
    for (let k = 0; k < count; k++) {
      const at = screenOf(n, k);
      for (let tx = 0; tx < 32; tx++) if (got.every((g, r) => tile(at, tx, r) === g)) hits.push(`${k}.${tx}`);
    }
    out.push(`${t}:${col}=${hits.slice(0, 3).join('/') || '-'}`);
  }
}
const ram = d.subarray(NT_DUMP.ram);
const lx = (l: number) => d[NT_DUMP.lineX + 2 * l] | (d[NT_DUMP.lineX + 2 * l + 1] << 8);
console.log(`frame ${f} cam ${(ram[0x203] << 8) | ram[0x202]} lines 0/100/200 x ${lx(0)}/${lx(100)}/${lx(200)} rows ${from}-${to}: ${out.join(' ')}`);
