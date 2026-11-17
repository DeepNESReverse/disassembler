/**
 * Which RAM cells a direction moves: from movie frame `at` of the run, each of right, left, up, down
 * held for N frames (from the same state), and the cells that change most steadily the matching way.
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/pad-cells.ts <at> [N]
 */
import { Run } from '../run.ts';
import { loadState, saveState } from '../machine.ts';
import { BUTTON } from '../machine.ts';

const [at = 700, n = 30] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(at);
const start = saveState(run.m);
const m = run.m;
m.nes.beforeVblank = undefined;
const dirs: [string, number][] = [
  ['right', BUTTON.right],
  ['left', BUTTON.left],
  ['up', BUTTON.up],
  ['down', BUTTON.down],
];
for (const [name, b] of dirs) {
  loadState(m, start);
  const series: number[][] = [];
  for (let i = 0; i < n; i++) {
    m.frame(b);
    series.push([...m.ram]);
  }
  const out: string[] = [];
  for (let a = 0; a < 0x800; a++) {
    const vs = series.map((r) => r[a]);
    const first = start ? vs[0] : 0;
    const last = vs[vs.length - 1];
    let ups = 0;
    let downs = 0;
    for (let i = 1; i < vs.length; i++) {
      if (vs[i] > vs[i - 1]) ups++;
      if (vs[i] < vs[i - 1]) downs++;
    }
    if ((ups >= n / 3 && downs === 0) || (downs >= n / 3 && ups === 0)) out.push(`$${a.toString(16).padStart(4, '0')} ${first.toString(16)}→${last.toString(16)}`);
  }
  console.log(`${name}: ${out.slice(0, 20).join('  ')}`);
}
