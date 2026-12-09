/** Where the TAS's main thread passes $E45F (the mission loop's top) in its first 4100 frames. */
import { Run } from '../run.ts';
const run = new Run();
const m = run.m;
const at: number[] = [];
m.hooks.exec = (pc) => { if (pc === 0xe45f && at.at(-1) !== run.frame) at.push(run.frame); };
run.to(4100);
const runs: string[] = [];
let s = at[0];
for (let i = 1; i <= at.length; i++) if (at[i] !== at[i - 1] + 1) { runs.push(`${s}-${at[i - 1]}`); s = at[i]; }
console.log(runs.join(' '));
