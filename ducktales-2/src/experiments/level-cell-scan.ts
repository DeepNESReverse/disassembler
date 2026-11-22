/**
 * Which RAM cells hold one small value through each level of the run and another in the next
 * (the level cell is among them), in the FCEUX capture.
 *   node --experimental-strip-types --no-warnings src/experiments/level-cell-scan.ts <frame> <frame> …
 */
import { readCapture } from '../capture.ts';

const at = process.argv.slice(2).map(Number);
const vals: number[][] = at.map(() => []);
for (const c of readCapture()) {
  const i = at.indexOf(c.frame);
  if (i >= 0) vals[i] = [...c.ram];
}
for (let a = 0; a < 0x800; a++) {
  const v = vals.map((r) => r[a]);
  if (new Set(v).size >= 4 && v.every((x) => x < 16)) {
    console.log(`$${a.toString(16).padStart(4, '0')}`, v.join(' '));
  }
}
