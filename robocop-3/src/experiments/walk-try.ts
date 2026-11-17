/**
 * How fast RoboCop walks with each walk set (src/hack-sets.ts, STATUS §12): from a run frame, Right
 * (or Left) held for n frames — the px gone (`$77/$84`), the camera's (`$12/$14`), his screen x
 * (`$15`) at its least and most, and the frames he stood still (a wall) — with the game's own walk,
 * walkFast and walkFaster.
 *   node --experimental-strip-types --no-warnings src/experiments/walk-try.ts <frame> <frames> [left]
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { Run } from '../run.ts';

const [from, n] = process.argv.slice(2, 4).map(Number);
const pad = process.argv[4] === 'left' ? 64 : 128;
for (const name of (process.env.SETS ?? 'none,walkFast,walkFaster').split(',')) {
  const run = new Run();
  run.to(from);
  const set = SETS[name] ?? {};
  if (set.codes) gameGenie(run.m, set.codes);
  const r = run.m.ram;
  const x = () => (r[0x84] << 8) | r[0x77];
  const cam = () => ((r[0x14] & 1) << 8) | r[0x12];
  const x0 = x();
  const c0 = cam();
  let lo = 255;
  let hi = 0;
  let still = 0;
  for (let f = from + 1; f <= from + n; f++) {
    for (const [a, v] of set.ram ?? []) r[a] = v;
    run.pads[f] = pad;
    const before = x();
    run.to(f);
    if (x() === before) still++;
    lo = Math.min(lo, r[0x15]);
    hi = Math.max(hi, r[0x15]);
  }
  console.log(`${name}: ${x() - x0} px in ${n} frames (camera ${(cam() - c0 + 512) % 512}), screen x $15 ${lo}-${hi}, ${still} frames still, level ${r[0x03]}`);
}
