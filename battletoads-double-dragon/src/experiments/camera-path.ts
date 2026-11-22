/**
 * The camera over the run from the FCEUX capture: area `$15`, x `$8E:$8D`, y `$90:$8F` (signed), every
 * `step` frames, and each area's x and y ranges.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-path.ts [step 200] [area …]
 */
import { readCapture } from '../capture.ts';

const [step = 200, ...areas] = process.argv.slice(2).map(Number);
const range = new Map<number, number[]>();
for (const c of readCapture()) {
  const r = c.ram;
  const a = r[0x15];
  if (!a || (areas.length && !areas.includes(a))) continue;
  const x = (r[0x8e] << 8) | r[0x8d];
  let y = (r[0x90] << 8) | r[0x8f];
  if (y >= 0x8000) y -= 0x10000;
  const g = range.get(a) ?? [Infinity, -Infinity, Infinity, -Infinity, c.frame, 0];
  range.set(a, [Math.min(g[0], x), Math.max(g[1], x), Math.min(g[2], y), Math.max(g[3], y), g[4], c.frame]);
  if (c.frame % step === 0) console.log(`${c.frame}: area ${a} x ${x} y ${y}`);
}
for (const [a, [x0, x1, y0, y1, f0, f1]] of range) console.log(`area ${a}: frames ${f0}-${f1}, x ${x0}-${x1}, y ${y0}-${y1}`);
