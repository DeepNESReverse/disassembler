/**
 * Every whole-screen draw over the run: the RLE screen loader `$E98F` (A = the nametable, X/Y its
 * data's address), the boss rooms' block overlay `$8621` (`$0309` the room), the stage setup
 * `$EDB1` (A = the stage) — with the frame, the bank at $A000 and the caller.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/screen-loads.ts [to] > runs/screen-loads.txt
 */
import { Run } from '../run.ts';

const to = Number(process.argv[2] ?? Infinity);
const run = new Run();
const m = run.m;
const end = Math.min(to, run.pads.length - 1);
const cpu = m.nes.cpu as unknown as { a: number; x: number; y: number; s: number };
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
const caller = () => {
  const lo = m.peek(0x100 + ((cpu.s + 1) & 0xff));
  const hi = m.peek(0x100 + ((cpu.s + 2) & 0xff));
  return h(((hi << 8) | lo) - 2, 4);
};
const bankA = () => m.prgOffset(0xa000) >> 13;
m.hooks.exec = (pc) => {
  const off = m.prgOffset(pc);
  if (pc === 0xe98f) {
    const ptr = cpu.x | (cpu.y << 8);
    console.log(`frame ${run.frame}: rle nt ${cpu.a} data $${h(ptr, 4)} (prg ${h(m.prgOffset(ptr), 5)}) bank@A000 ${bankA()} from $${caller()}`);
  } else if (pc === 0x8621 && off === 0x1c621) {
    console.log(`frame ${run.frame}: boss room blocks $0309=${m.ram[0x309]}`);
  } else if (pc === 0xedb1 && off === 0x1edb1) {
    console.log(`frame ${run.frame}: stage setup ${cpu.a} from $${caller()}`);
  }
};
run.to(end);
console.log(`to ${end}`);
