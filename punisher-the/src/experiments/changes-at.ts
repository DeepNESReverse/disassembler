/**
 * The RAM cells that change on every one of the given movie frames (against the frame before) and
 * on few others in the span around them: a health or ammo cell shows up as the one that steps with
 * the HUD.
 *   POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/changes-at.ts <frame> …
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const lo = frames[0] - 60;
const hi = frames[frames.length - 1] + 60;
const run = new Run();
run.to(lo - 1);
let prev = run.m.ram.slice();
const changes = Array.from({ length: 0x800 }, () => [] as [number, number, number][]);
for (let f = lo; f <= hi; f++) {
  run.to(f);
  for (let a = 0; a < 0x800; a++) if (run.m.ram[a] !== prev[a]) changes[a].push([f, prev[a], run.m.ram[a]]);
  prev = run.m.ram.slice();
}
const near = (f: number, g: number) => Math.abs(f - g) <= 2;
for (let a = 0; a < 0x800; a++) {
  const ch = changes[a];
  if (!frames.every((f) => ch.some(([g]) => near(f, g)))) continue;
  if (ch.length > Number(process.env.MAXCH ?? frames.length * 3)) continue;
  console.log(`$${a.toString(16).padStart(4, '0')}: ${ch.map(([f, x, y]) => `${f}:${x.toString(16)}→${y.toString(16)}`).join(' ')}`);
}
