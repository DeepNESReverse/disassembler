/**
 * Which RAM cells hold the camera: over movie frames <from>-<to>, every pair of cells (lo, hi =
 * any cell) whose 16-bit value minus the PPU's scroll on line 120 (x in the 512-px plane, or y in
 * the 480-px plane) stays the same modulo the plane on every frame.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to> [x|y]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const axis = process.argv[4] ?? 'x';
const run = new Run();
run.to(from);
const rams: Uint8Array[] = [];
const scroll: number[] = [];
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  rams.push(run.m.ram.slice());
  scroll.push(axis === 'x' ? run.m.lineX[120] : run.m.lineY[120]);
}
const plane = Number(process.env.PLANE ?? (axis === 'x' ? 512 : 480));
const moving = new Set(scroll).size;
console.log(`${rams.length} frames, ${moving} scroll values`);
const lows: number[] = [];
for (let lo = 0; lo < 0x800; lo++) {
  if (lo >= 0x100 && lo < 0x200) continue;
  if (new Set(rams.map((r) => r[lo])).size < Math.min(8, moving)) continue;
  lows.push(lo);
}
for (const lo of lows) {
  for (let hi = -1; hi < 0x800; hi++) {
    if (hi >= 0x100 && hi < 0x200) continue;
    const v = (r: Uint8Array) => (hi < 0 ? 0 : r[hi] << 8) | r[lo];
    for (const lag of [0, 1]) {
      const d0 = (((v(rams[0]) - scroll[lag]) % plane) + plane) % plane;
      let ok = true;
      for (let i = 1; i + lag < rams.length && ok; i++) {
        if ((((v(rams[i]) - scroll[i + lag]) % plane) + plane) % plane !== d0) ok = false;
      }
      if (ok) console.log(`lo $${lo.toString(16)} hi ${hi < 0 ? '-' : '$' + hi.toString(16)}, scroll ${lag} frame later: value - scroll = ${d0} (mod ${plane})`);
    }
  }
}
