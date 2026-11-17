/**
 * The race in the title's loaders: `$E868` polls `$2002` for the vblank flag while the NMI is on.
 * Per frame in the range: the cycle (from the frame's start) and line of the NMI's entry, its RTI,
 * and every `$2002` read by `$E868` that saw the flag up, plus the first and last poll after the RTI.
 *   node --experimental-strip-types --no-warnings src/experiments/poll-race.ts <from> <to>
 */
import { Run } from '../run.ts';
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';

const [from = 174, to = 180] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const nes = run.m.nes as unknown as { line: number; frame: number; cpu: { cycles: number }; frameStart: number; consoleFrames: boolean };
const at = () => {
  const start = nes.consoleFrames ? nes.frameStart : nes.frame * FRAME_CYCLES;
  return `f${run.frame} line ${nes.line} +${(nes.cpu.cycles - start).toFixed(1)}`;
};
let lastPc = 0;
let inNmi = false;
let afterRti = 0;
run.m.hooks.exec = (pc) => {
  if (pc === 0xe6e6) {
    console.log(`${at()}: NMI (interrupted $${lastPc.toString(16)})`);
    inNmi = true;
  }
  if (inNmi && lastPc === 0xe711) {
    console.log(`${at()}: RTI back to $${pc.toString(16)}`);
    inNmi = false;
    afterRti = 3;
  }
  lastPc = pc;
};
run.m.hooks.read = (a, v) => {
  if ((a & 0xe007) !== 0x2002 || lastPc !== 0xe868) return;
  const vb = (nes as unknown as { vblankAt: number }).vblankAt;
  const near = nes.line === 240 && (nes.cpu.cycles % 29780.5) > 27300;
  if (v & 0x80 || afterRti > 0 || near) console.log(`${at()}: $E868 reads $2002 = ${v.toString(16)} (cycles ${nes.cpu.cycles.toFixed(2)}, vblankAt ${vb.toFixed(2)})`);
  if (afterRti > 0) afterRti--;
};
run.to(to);
