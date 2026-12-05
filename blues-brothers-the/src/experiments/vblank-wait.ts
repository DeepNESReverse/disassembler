/**
 * The boot's wait for 15 vblanks by polling $2002 (bank 5 $BE00-$BE0D: BPL until the flag is up,
 * BMI until it is down, 15 times) and where the licence loop ($F740: two NMIs, then the pad) starts.
 * Prints the frame of each vblank the poll saw ($BE07 first reached after the BPL loop) and the
 * frames the licence loop reads the pad ($F746). STATES=0.
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const m = run.m;
const seen: string[] = [];
const lic: number[] = [];
let prev = 0;
m.hooks.exec = (p) => {
  if (p === 0xbe07 && prev === 0xbe05) seen.push(`${run.frame}:${m.cpu.cycles}`);
  if (p === 0xf746) lic.push(run.frame);
  if (p === 0xf4d5) console.log('licence path $F4D5 at frame', run.frame);
  prev = p;
};
run.to(80);
console.log('vblanks seen by the $2002 poll (frame:cycle):', seen.join(' '));
console.log('licence loop pad reads at frames:', lic.join(' '));
