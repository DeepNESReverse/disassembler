/**
 * Every NMI and every `$2000`/`$2002` access over some frames of the run, with the PPU line, the
 * CPU cycle and the PC: where a second NMI in one frame comes from (frame 6565, wait-margin.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/nmi-writes.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const nes = run.m.nes as unknown as { cpu: { cycles: number }; line: number; vblankAt: number };
const prg = run.m.cart.prg;
const nmi = prg[prg.length - 6] | (prg[prg.length - 5] << 8);
const hex = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
let pc0 = 0;
const at = () => `frame ${run.frame} line ${nes.line} cycle ${nes.cpu.cycles - nes.vblankAt} after vblank, pc $${hex(pc0)}`;
run.m.hooks.exec = (pc) => {
  if (pc === nmi) console.log(`NMI    ${at()}`);
  pc0 = pc;
};
run.m.hooks.write = (a, v) => {
  if (a === 0x2000) console.log(`$2000=${hex(v, 2)} ${at()}`);
};
run.m.hooks.read = (a, v) => {
  if (a === 0x2002 && v & 0x80) console.log(`$2002 ${hex(v, 2)} ${at()}`);
};
run.to(to);
