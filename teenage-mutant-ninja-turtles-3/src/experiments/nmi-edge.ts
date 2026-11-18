/**
 * Where each NMI is taken here against the vblank flag: the instruction boundary before which it
 * was taken (the cycle the handler's first instruction starts) and the boundary before that, both
 * as cycles after `vblankAt` (line 241, dot 1), with the frame's parity (this NES's frames are
 * 29 780 and 29 781 cycles in turn). FCEUX takes it at the first boundary at or past its own time;
 * the range of both columns over many frames bounds that time.
 *   node --experimental-strip-types --no-warnings src/experiments/nmi-edge.ts <from> <to>
 */
import { Run } from '../run.ts';
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const nes = run.m.nes as unknown as { vblankAt: number; frame: number };
let vblankAt = 0;
let prevBoundary = 0;
let boundary = 0;
const ppu = run.m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  // As the frame sets it (machine.ts' runFrame), right after this call.
  if (line === 241) vblankAt = nes.frame * FRAME_CYCLES + 241 * (341 / 3) + 1 / 3;
};
run.m.hooks.exec = (pc) => {
  if (pc === 0xf814) {
    const c = run.m.cpu.cycles - 7; // the boundary the NMI was taken at (its 7 cycles came first)
    console.log(`frame ${run.frame} (${nes.frame & 1 ? 'odd' : 'even'}): NMI at vblank + ${(c - vblankAt).toFixed(2)}, the boundary before at + ${(prevBoundary - vblankAt).toFixed(2)}; cycle ${c}, vblankAt ${vblankAt.toFixed(2)}`);
  }
  prevBoundary = boundary;
  boundary = run.m.cpu.cycles;
};
run.to(to);
