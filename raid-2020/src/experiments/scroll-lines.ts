/**
 * The scroll the PPU drew lines with (machine lineX / lineY) against the camera in RAM, on a few frames
 * of scene n's visit: node --experimental-strip-types --no-warnings src/experiments/scroll-lines.ts <n> <frame …>
 */
import { intoLevel, camera } from '../visit.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const [n, ...fs] = positional().map(Number);
const run = intoLevel(n);
const m = run.m;
for (const f of fs) {
  run.to(f);
  const ls = [0, 23, 24, 25, 31, 32, 100, 215, 216, 239];
  console.log(`${f}: camera ${camera(m.ram)} | ` + ls.map((l) => `L${l} x${m.lineX[l]} y${m.lineY[l]} m${m.lineMask[l].toString(16)}`).join(' '));
}
