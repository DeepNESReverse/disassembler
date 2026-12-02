/**
 * Every frame of the run: the nametables against the decoded map (STATUS §3).
 *   node … src/check.ts [from] [to]
 *
 * Horizontal mirroring: $2000 above $2800 is the map's whole height (60 rows), and its 32 columns
 * are a ring the game writes one map column into as the robot moves (the column at $84A3, the
 * robot's own six tiles at $82E1). A nametable column k holds the map column ≡ k (mod 32) nearest
 * the robot's column `$3D`. Its six tiles ($61-$6C, written as $40-$45) are left out.
 */
import { Run } from './run.ts';
import { COLUMNS, levelMap, levelTiles, mapCells } from './level.ts';

const from = Number(process.argv[2] ?? 560);
const to = Number(process.argv[3] ?? 1400);
const run = new Run();
run.to(from - 1);
const m = run.m;
let frames = 0, tiles = 0, bad = 0;
const firstBad: string[] = [];
const reasons = new Map<string, number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  if (m.ram[0x49] === 0 || m.ram[0x74] === 0) continue;
  const level = m.ram[0x74];
  const cells = mapCells(m.ram[0x72]);
  const kinds = levelTiles(level);
  const nt = m.ppu.snapshot().nametables;
  const robot = m.ram[0x3d];
  const skip = new Set<number>();
  for (let i = 0; i < 6; i++) skip.add(m.ram[0x61 + i * 2] | (m.ram[0x62 + i * 2] << 8));
  frames++;
  for (let k = 0; k < 32; k++) {
    const w = (robot - 15 + ((k - (robot - 15)) & 31)) & 255; // within robot-15 .. robot+16
    for (let r = 0; r < 60; r++) {
      const page = r < 30 ? 0 : 2;
      const addr = 0x2000 + page * 0x400 + (r % 30) * 32 + k;
      if (skip.has(addr)) continue;
      const got = nt[page * 1024 + (r % 30) * 32 + k];
      const want = kinds[cells[r * COLUMNS + w]];
      tiles++;
      if (got !== want) {
        const stale = kinds[cells[r * COLUMNS + ((w + 32) & 255)]] === got || kinds[cells[r * COLUMNS + ((w - 32) & 255)]] === got;
        const why = got < 0x90 ? 'robot/enemy tile' : stale ? `stale (col ${w - robot >= 0 ? '+' : ''}${w - robot})` : 'other';
        reasons.set(why, (reasons.get(why) ?? 0) + 1);
        bad++;
        if (firstBad.length < 12) firstBad.push(`f${f} col ${w} row ${r}: ${got.toString(16)} ≠ ${want.toString(16)}`);
      }
    }
  }
}
console.log(`${frames} frames, ${tiles} tiles, ${bad} differ`);
console.log([...reasons].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join('\n'));
if (process.env.SHOW) console.log(firstBad.join('\n'));
