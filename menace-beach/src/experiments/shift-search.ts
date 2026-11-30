/**
 * Where the BizHawk movie and FCEUX part: in FCEUX (and here, in step with it) the hero loses a life
 * on movie frames 5334 and 6538 in world 3, which the TAS completes on NesHawk. If the two emulators
 * count a different number of frames somewhere (a lag frame), the input after that point is shifted.
 * This tries, for each cut frame `c` and shift `k`, the movie with `k` empty frames put in at `c`
 * (k < 0: |k| frames taken out there), played by `Run` (in step with FCEUX, STATUS §3), and reports
 * the first frame the hero loses a life (the lives `$0176`), if any.
 *   node --experimental-strip-types --no-warnings src/experiments/shift-search.ts <from> <to> <step> [shifts]
 */
import { saveState, loadState } from '../machine.ts';
import { Run } from '../run.ts';

const [from, to, step] = process.argv.slice(2, 5).map(Number);
const shifts = (process.argv[5] ?? '-3,-2,-1,1,2,3').split(',').map(Number);
const LIVES = 0x176;
const run = new Run();
const original = [...run.pads];
const pads = run.pads as number[];
const setPads = (list: number[]) => pads.splice(0, pads.length, ...list);
for (let c = from; c <= to; c += step) {
  setPads(original);
  run.to(c - 1);
  const base = saveState(run.m);
  const baseFrame = run.frame;
  for (const k of shifts) {
    setPads(k > 0 ? [...original.slice(0, c), ...new Array(k).fill(0), ...original.slice(c)] : [...original.slice(0, c), ...original.slice(c - k)]);
    let lost = -1;
    while (run.frame < pads.length) {
      run.to(run.frame + 1);
      if (run.m.ram[LIVES] < 4) {
        lost = run.frame;
        break;
      }
    }
    console.log(`cut ${c} shift ${k}: ${lost < 0 ? 'no life lost to the end' : `life lost at ${lost}`}`);
    loadState(run.m, base);
    run.frame = baseFrame;
  }
}
