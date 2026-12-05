/**
 * Do the decoded columns (level.ts) stand in the nametables? At movie frame F, for the record R,
 * every nametable column (both CIRAM pages, 32 columns) against every decoded column at row offsets
 * 0-4: prints the best match per nametable column.
 *   node --experimental-strip-types --no-warnings src/experiments/column-match.ts <frame> <record>
 */
import { Run } from '../../libs/kit/src/run.ts';
import { columnCount, decodeColumn, record } from '../level.ts';

const f = Number(process.argv[2]);
const r = record(Number(process.argv[3] ?? 0));
const run = new Run();
run.to(f);
const vram = (run.m.ppu as unknown as { vram: Uint8Array }).vram;
const cols = Array.from({ length: columnCount(r) }, (_, k) => decodeColumn(r, k));
const n = cols[0].length;
let full = 0;
for (const page of [0, 0x400]) {
  const line: string[] = [];
  for (let x = 0; x < 32; x++) {
    let best = { k: -1, off: 0, hit: 0 };
    for (let off = 4; off <= 4; off++)
      for (let k = 0; k < cols.length; k++) {
        let hit = 0;
        for (let y = 0; y < n && y + off < 30; y++) if (vram[page + (y + off) * 32 + x] === cols[k][y]) hit++;
        if (hit > best.hit) best = { k, off, hit };
      }
    if (best.hit >= Math.min(n, 30 - best.off)) full++;
    line.push(`${best.k}@${best.off}:${best.hit}`);
  }
  console.log(`page ${page.toString(16)}: ${line.join(' ')}`);
}
console.log(`${full} of 64 nametable columns match a decoded column whole (${n} tiles a column, ${cols.length} columns)`);
