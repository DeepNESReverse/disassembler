/**
 * Each tile column of the two nametables at a movie frame, matched against every tile column of the
 * level as level.ts decodes it (26 tiles, the field): the map column it equals, or how close the
 * nearest comes (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/nt-columns.ts <frame> <level> <screens>
 */
import { Run } from '../run.ts';
import { ROWS, level, tileAt } from '../level.ts';

const [f, n, screens] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(f);
const ppu = run.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const l = level(n, screens);
const out: string[] = [];
for (const t of [0, 1]) {
  for (let col = 0; col < 32; col++) {
    const got = Array.from({ length: ROWS * 2 }, (_, r) => ppu.vram[ppu.bank(t) + r * 32 + col]);
    let best = { tx: -1, d: 99 };
    for (let tx = 0; tx < screens * 32; tx++) {
      let d = 0;
      for (let r = 0; r < ROWS * 2; r++) if (tileAt(l, tx, r).tile !== got[r]) d++;
      if (d < best.d) best = { tx, d };
    }
    out.push(`${t}:${col}=${best.tx}${best.d ? `(${best.d})` : ''}`);
  }
}
console.log(`frame ${f}: ${out.join(' ')}`);
