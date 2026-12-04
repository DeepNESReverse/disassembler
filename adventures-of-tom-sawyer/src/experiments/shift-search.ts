/**
 * Where the BizHawk movie and FCEUX part: in FCEUX (and here, in step with it) Tom loses a life on
 * movie frame 3277 in stage 1 (STATUS §2); the TAS finishes the game on NesHawk. If the two emulators
 * count a different number of frames somewhere (a lag frame), the input after that point is shifted.
 * This tries, for each cut frame `c` and shift `k`, the movie with `k` empty frames put in at `c`
 * (k < 0: |k| frames taken out there), played by `Run` (in step with FCEUX, STATUS §3), and reports
 * the first frame the hero loses a life (the lives `$0504`) before `UNTIL`, if any.
 * `PRE=cut:k,…` puts in the shifts found before (as shift-play.ts) first.
 *   node --experimental-strip-types --no-warnings src/experiments/shift-search.ts <from> <to> <step> [shifts]
 */
import { saveState, loadState } from '../machine.ts';
import { Run } from '../run.ts';

const [from, to, step] = process.argv.slice(2, 5).map(Number);
const shifts = (process.argv[5] ?? '-3,-2,-1,1,2,3').split(',').map(Number);
// The lives (Tom Sawyer: `$00B0`, STATUS §2).
const LIVES = 0xb0;
const UNTIL = Number(process.env.UNTIL ?? Infinity);
// The lives the hero has where the search starts.
const LIVES_AT = Number(process.env.LIVES_AT ?? 3);
const run = new Run();
let original = [...run.pads];
const pre = (process.env.PRE ?? '')
  .split(',')
  .filter(Boolean)
  .map((x) => x.split(':').map(Number));
for (const [cut, k] of [...pre].sort((a, b) => b[0] - a[0])) {
  original =
    k > 0
      ? [...original.slice(0, cut), ...new Array(k).fill(0), ...original.slice(cut)]
      : [...original.slice(0, cut), ...original.slice(cut - k)];
}
const pads = run.pads as number[];
const setPads = (list: number[]) => pads.splice(0, pads.length, ...list);
for (let c = from; c <= to; c += step) {
  setPads(original);
  run.to(c - 1);
  const base = saveState(run.m);
  const baseFrame = run.frame;
  for (const k of shifts) {
    setPads(
      k > 0
        ? [...original.slice(0, c), ...new Array(k).fill(0), ...original.slice(c)]
        : [...original.slice(0, c), ...original.slice(c - k)],
    );
    let lost = -1;
    while (run.frame < Math.min(pads.length, UNTIL)) {
      run.to(run.frame + 1);
      if (run.m.ram[LIVES] < LIVES_AT) {
        lost = run.frame;
        break;
      }
    }
    console.log(`cut ${c} shift ${k}: ${lost < 0 ? 'no life lost' : `life lost at ${lost}`}`);
    loadState(run.m, base);
    run.frame = baseFrame;
  }
}
