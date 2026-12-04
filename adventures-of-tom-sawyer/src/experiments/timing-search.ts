/**
 * From a frame of the movie played with a timing (`timing-try.ts`), try other timings and frame
 * shifts from there on, each until Tom loses a life (`$00B0`) or `UNTIL`:
 *   - `t:<dma>:<nmi>` the timing from `FROM` on;
 *   - `s:<cut>:<k>` k empty frames put in at movie frame cut (k < 0: taken out), as shift-search.ts.
 *   DMA=513 NMI=0 FROM=21800 node --experimental-strip-types --no-warnings src/experiments/timing-search.ts t:513:-0.25 s:22000:1 …
 * `SHIFTS=from:to:step:k,k…` adds every such shift.
 */
import { loadState, saveState } from '../machine.ts';
import { timedRun, type Timing } from './timing-try.ts';

const FROM = Number(process.env.FROM ?? 21800);
const UNTIL = Number(process.env.UNTIL ?? 36034);
const base: Timing = { dma: process.env.DMA ?? '513', nmi: Number(process.env.NMI ?? 0) };
const t: Timing = { ...base };
const run = timedRun(base.dma, base.nmi, Number(process.env.LEAD ?? 0), t);
const pads = run.pads as number[];
const original = [...pads];
run.to(FROM);
const state = saveState(run.m);
const lives0 = run.m.ram[0xb0];

const tries = process.argv.slice(2);
if (process.env.SHIFTS) {
  const [from, to, step, ks] = process.env.SHIFTS.split(':');
  for (let c = Number(from); c <= Number(to); c += Number(step))
    for (const k of ks.split(',')) tries.push(`s:${c}:${k}`);
}
for (const tr of tries) {
  const [kind, a, b] = tr.split(':');
  Object.assign(t, base);
  let list = original;
  if (kind === 't') Object.assign(t, { dma: a, nmi: Number(b) });
  else {
    const [cut, k] = [Number(a), Number(b)];
    list =
      k > 0
        ? [...original.slice(0, cut), ...new Array(k).fill(0), ...original.slice(cut)]
        : [...original.slice(0, cut), ...original.slice(cut - k)];
  }
  pads.splice(0, pads.length, ...list);
  loadState(run.m, state);
  run.frame = FROM;
  let lost = -1;
  while (run.frame < UNTIL) {
    run.to(run.frame + 1);
    if (run.m.ram[0xb0] < lives0) {
      lost = run.frame;
      break;
    }
  }
  console.log(`${tr}: ${lost < 0 ? `no life lost to ${UNTIL}` : `life lost at ${lost}`}`);
}
