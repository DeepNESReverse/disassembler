/**
 * Where the player's place is kept: 16-bit cell pairs (lo, hi) whose value minus the camera
 * (`$06D0/$06D1` x, `$06CE/$06CF` y) stays on screen (0-255, 0-239) on every frame of <from>-<to>
 * and moves (at least `min` distinct values).
 *   node --experimental-strip-types --no-warnings src/experiments/player-cells.ts <from> <to> [x|y] [min]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const axis = process.argv[4] ?? 'x';
const min = Number(process.argv[5] ?? 50);
const run = new Run();
run.to(from);
const rams: Uint8Array[] = [];
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  rams.push(run.m.ram.slice());
}
const cam = (r: Uint8Array) => (axis === 'x' ? (r[0x6d1] << 8) | r[0x6d0] : (r[0x6cf] << 8) | r[0x6ce]);
const span = axis === 'x' ? 256 : 240;
for (let lo = 0x10; lo < 0x800; lo++) {
  if (lo >= 0x100 && lo < 0x200) continue;
  for (let hi = 0x10; hi < 0x800; hi++) {
    if (hi === lo || (hi >= 0x100 && hi < 0x200)) continue;
    let ok = true;
    const vals = new Set<number>();
    for (const r of rams) {
      const v = (r[hi] << 8) | r[lo];
      const d = v - cam(r);
      if (d < 0 || d >= span) {
        ok = false;
        break;
      }
      vals.add(v);
    }
    if (ok && vals.size >= min) console.log(`lo $${lo.toString(16)} hi $${hi.toString(16)}: ${vals.size} values`);
  }
}
