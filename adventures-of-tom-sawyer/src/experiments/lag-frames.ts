/**
 * Frames where the game's own frame isn't done when the next NMI comes (a lag frame): the NMI
 * handler's entry (`NMI` vector) is counted against its `RTI`s per movie frame, and the cycles from
 * the NMI to the handler's last `RTI` printed for the frames given. A timing that makes a frame lag
 * where NesHawk's didn't moves every object a frame behind (STATUS §2).
 *   DMA=q node --experimental-strip-types --no-warnings src/experiments/lag-frames.ts <from> <to>
 */
import { Run } from '../run.ts';
import { timedRun } from './timing-try.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const run = process.env.DMA
  ? timedRun(process.env.DMA, Number(process.env.NMI ?? 0), Number(process.env.LEAD ?? 0))
  : new Run();
const m = run.m as unknown as {
  hooks: { exec?: (pc: number) => void };
  nes: { cpu: { cycles: number } };
  peek(a: number): number;
};
const nmi = m.peek(0xfffa) | (m.peek(0xfffb) << 8);
run.to(from - 1);
let entered = 0;
let left = 0;
let at = 0;
let spent = 0;
let spinning = 0;
m.hooks.exec = (pc) => {
  if (pc === nmi) {
    entered++;
    at = m.nes.cpu.cycles;
  } else if (m.peek(pc) === 0x40) {
    left++;
    spent = m.nes.cpu.cycles - at;
  } else if (pc === 0xf89a) spinning++;
};
const lines: string[] = [];
for (let f = from; f <= to; f++) {
  entered = left = spinning = 0;
  run.to(f);
  lines.push(`${f}: nmi ${entered} rti ${left} spent ${spent} idle INCs ${spinning}`);
}
console.log(`NMI handler $${nmi.toString(16).toUpperCase()}`);
console.log(lines.join('\n'));
