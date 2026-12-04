/**
 * The movie played with a timing (`timing-try.ts`): every change of the cells `CELLS` (hex), or with
 * none given, the cells that change at most `MAX` times with small values (the stage counter's
 * candidates).
 *   DMA=513 NMI=0 CELLS=b0 node --experimental-strip-types --no-warnings src/experiments/timed-cells.ts [until]
 */
import { timedRun } from './timing-try.ts';

const until = Number(process.argv[2] ?? 36034);
const run = timedRun(
  process.env.DMA ?? '513',
  Number(process.env.NMI ?? 0),
  Number(process.env.LEAD ?? 0),
);
const cells = (process.env.CELLS ?? '')
  .split(',')
  .filter(Boolean)
  .map((h) => parseInt(h, 16));
const MAX = Number(process.env.MAX ?? 12);
const hex = (n: number, w = 2) => n.toString(16).padStart(w, '0').toUpperCase();
const seen = new Map<number, [number, number][]>();
let prev = run.m.ram.slice();
while (run.frame < until) {
  run.to(run.frame + 1);
  const ram = run.m.ram;
  for (let a = 0; a < 0x800; a++)
    if (ram[a] !== prev[a] && (!cells.length || cells.includes(a))) {
      let l = seen.get(a);
      if (!l) seen.set(a, (l = []));
      if (l.length <= MAX) l.push([run.frame, ram[a]]);
    }
  prev = ram.slice();
}
for (const [a, l] of [...seen].sort((x, y) => x[0] - y[0])) {
  if (!cells.length && (l.length > MAX || Math.max(...l.map(([, v]) => v)) > 15 || l.length < 3))
    continue;
  console.log(`$${hex(a, 4)}`, l.map(([f, v]) => `${f}:${hex(v)}`).join(' '));
}
