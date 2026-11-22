/**
 * Which RAM cells hold given values on given frames of the FCEUX capture (all of them at once):
 *   node --experimental-strip-types --no-warnings src/experiments/value-cells.ts <frame>=<hex> …
 * e.g. the experience counter by the status bar's EXP on stills (STATUS §7).
 */
import { readCapture } from '../capture.ts';

const want = new Map(process.argv.slice(2).map((a) => [Number(a.split('=')[0]), parseInt(a.split('=')[1], 16)]));
let cand: Set<number> | null = null;
for (const c of readCapture()) {
  const v = want.get(c.frame);
  if (v === undefined) continue;
  const now = new Set([...Array(0x800).keys()].filter((i) => c.ram[i] === v));
  cand = cand ? new Set([...cand].filter((i) => now.has(i))) : now;
}
console.log([...cand!].map((i) => '$' + i.toString(16).padStart(4, '0')).join(' '));
