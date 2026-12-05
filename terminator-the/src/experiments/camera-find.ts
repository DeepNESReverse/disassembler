/**
 * Which RAM cells hold the camera: over movie frames [from, to], the word pairs (lo, hi) whose value
 * modulo 512 is the scroll the field's line `line` was drawn with (m.lineX / m.lineY), on every frame.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-find.ts <from> <to> [x|y] [line] [mod] [sign 1|-1]
 */
import { Run } from '../../libs/kit/src/run.ts';

const from = Number(process.argv[2]);
const to = Number(process.argv[3]);
const axis = process.argv[4] ?? 'x';
const line = Number(process.argv[5] ?? 120);
const run = new Run();
run.to(from);
const m = run.m as unknown as { ram: Uint8Array; lineX: Int16Array; lineY: Int16Array };
const mod = Number(process.argv[6] ?? (axis === 'x' ? 512 : 480));
const sign = Number(process.argv[7] ?? 1);
const alive = new Set<number>();
for (let lo = 0; lo < 0x800; lo++) for (let hi = 0; hi < 0x800; hi++) if (hi !== lo) alive.add(lo * 0x800 + hi);
let frames = 0;
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const s = axis === 'x' ? m.lineX[line] : m.lineY[line] - line;
  frames++;
  for (const k of alive) {
    const lo = Math.floor(k / 0x800);
    const hi = k % 0x800;
    const v = m.ram[lo] | (m.ram[hi] << 8);
    if (((sign * v - s) % mod + mod) % mod !== 0) alive.delete(k);
  }
  if (alive.size < 40) break;
}
const out = [...alive].slice(0, 30).map((k) => `$${Math.floor(k / 0x800).toString(16)}/$${(k % 0x800).toString(16)}`);
console.log(`${alive.size} pairs after ${frames} frames: ${out.join(' ')}`);
