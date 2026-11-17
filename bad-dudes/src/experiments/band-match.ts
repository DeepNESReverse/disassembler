/**
 * The trucks' and the train's levels: each tile column of the nametables at a movie frame, its
 * tile rows `from`-`to`, matched against the tile columns of every screen of the level's list taken
 * as a layout of `rows` block rows from its row `skip` (STATUS §5). Prints, per nametable column,
 * the screen index and its tile column that equal it.
 *   node --experimental-strip-types --no-warnings src/experiments/band-match.ts <frame> <level> <from> <to> <skip>
 */
import { Run } from '../run.ts';
import { prg, screenOf } from '../level.ts';

const [f, n, from, to, skip] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(f);
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const word = (o: number) => prg[o] | (prg[o + 1] << 8);
const tiles = 0x0e000 + (0xad38 + 8 * n - 0xa000);
const bank = [0x4000, 0x4000, 0x6000, 0x6000, 0x8000, 0x8000, 0xa000][n];
const tileTable = bank + word(tiles) - 0x8000;
const tile = (at: number, tx: number, ty: number) => prg[tileTable + 4 * prg[at + ((ty >> 1) + skip) * 16 + (tx >> 1)] + ((ty & 1) << 1) + (tx & 1)];
const out: string[] = [];
for (const t of [0, 1]) {
  for (let col = 0; col < 32; col++) {
    const got = Array.from({ length: to - from + 1 }, (_, r) => ppu.vram[ppu.bank(t) + (from + r) * 32 + col]);
    const hits: string[] = [];
    for (let k = 0; k < 16; k++) {
      const at = screenOf(n, k);
      for (let tx = 0; tx < 32; tx++) if (got.every((g, r) => tile(at, tx, r) === g)) hits.push(`${k}.${tx}`);
    }
    out.push(`${t}:${col}=${hits.slice(0, 3).join('/') || '-'}`);
  }
}
console.log(`frame ${f} cam ${(m.ram[0x203] << 8) | m.ram[0x202]} band ${m.lineX[150]} rows ${from}-${to}: ${out.join(' ')}`);
