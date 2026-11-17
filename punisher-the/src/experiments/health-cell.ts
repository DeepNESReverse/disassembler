/**
 * The cell the energy bar is drawn from: the bar is five HUD tiles kept at `$0244-$0248` ($34 a full
 * tile, $2D-$33 one to seven eighths, $00 empty), so its level is 0-40. Lists the RAM cells whose
 * value is that level (or a fixed multiple of it) on every frame of the span where the bar changes.
 *   POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/health-cell.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from = 18600, to = 19700] = process.argv.slice(2).map(Number);
const run = new Run();
const tile = (t: number) => (t === 0x34 ? 8 : t >= 0x2d && t < 0x34 ? t - 0x2c : 0);
const candidates = new Map<string, number>(); // "cell×k" → frames it held
let frames = 0;
const levels = new Set<number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  const level = [0x244, 0x245, 0x246, 0x247, 0x248].reduce((s, a) => s + tile(r[a]), 0);
  levels.add(level);
  frames++;
  for (let a = 0; a < 0x800; a++) {
    for (const k of [1, 2, 4, 8]) {
      if (r[a] === level * k || (k === 8 && r[a] === Math.min(255, level * k))) candidates.set(`${a}×${k}`, (candidates.get(`${a}×${k}`) ?? 0) + 1);
    }
  }
}
console.log(`levels seen: ${[...levels].sort((a, b) => a - b).join(' ')}`);
for (const [k, n] of [...candidates].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
  const [a, m] = k.split('×').map(Number);
  console.log(`$${a.toString(16).padStart(4, '0')} = level × ${m}: ${n} of ${frames} frames`);
}
