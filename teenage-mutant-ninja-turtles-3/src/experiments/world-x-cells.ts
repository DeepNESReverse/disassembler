/**
 * Which RAM cell pairs (lo, hi) hold a world x that stays on screen: over movie frames
 * <from>..<to>, (hi:lo) - camera x within 0-255 on every frame, and moving. The turtles' x is
 * among them (with their objects' slots).
 *   node --experimental-strip-types --no-warnings src/experiments/world-x-cells.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const frames: Uint8Array[] = [];
for (let f = from; f <= to; f += 4) {
  run.to(f);
  frames.push(run.m.ram.slice());
}
const out: string[] = [];
for (let lo = 0x10; lo < 0x800; lo++) {
  for (let gap = 1; gap < 0x80; gap++) {
    const hi = lo + gap;
    if (hi >= 0x800) continue;
    let ok = true;
    let min = Infinity;
    let max = -Infinity;
    for (const r of frames) {
      const cam = r[0x761] | (r[0x762] << 8);
      const d = (r[lo] | (r[hi] << 8)) - cam;
      if (d < -16 || d > 272) {
        ok = false;
        break;
      }
      min = Math.min(min, d);
      max = Math.max(max, d);
    }
    if (ok && max - min > 100) out.push(`$${lo.toString(16)} hi $${hi.toString(16)}: screen x ${min}…${max}`);
  }
}
console.log(out.join('\n'));
