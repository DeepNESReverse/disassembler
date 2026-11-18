/**
 * What takes the CPU from the main loop in a frame, on this NES: the NMI and IRQ entries, each DMC
 * stall (FceuxDmc), the sprite DMA, with their line and cycle; and the main loop's steps (`$F80F`,
 * the ROR of `$44`) counted.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-events.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const dmc = run.m.dmc;
const hook = dmc.hook.bind(dmc);
let steps = 0;
let stalls = 0;
dmc.hook = (t) => {
  const s = hook(t);
  if (s) {
    stalls++;
    if (process.env.ALL) console.log(`  stall line ${run.m.nes.line} cycle ${t} (${dmc.size} left)`);
  }
  return s;
};
let prevPc = 0;
run.m.hooks.exec = (pc) => {
  if (pc === 0xf80f) steps++;
  if (pc === 0xf814 || pc === 0x00e3) console.log(`  ${pc === 0xf814 ? 'NMI' : 'IRQ'} line ${run.m.nes.line} cycle ${run.m.cpu.cycles} from $${prevPc.toString(16)}`);
  prevPc = pc;
};
const ppu = run.m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 240) {
    console.log(`frame ${run.frame + 1} ends: ${steps} loop steps, ${stalls} DMC stalls, ${dmc.size} bytes left, $43/$44 ${run.m.ram[0x43].toString(16)} ${run.m.ram[0x44].toString(16)}`);
    steps = 0;
    stalls = 0;
  }
  scanline(line);
};
run.to(to);
