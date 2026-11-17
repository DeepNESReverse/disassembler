/**
 * Every `$2000` write that turns the NMI on during vblank, with how many CPU cycles after the
 * vblank flag went up (dot 1 of line 241) it lands, and whether the flag was read down before it.
 * FCEUX's new PPU takes the NMI then, the old one (and this NES by default) does not: the gap
 * decides it (STATUS §2).
 *   node --experimental-strip-types --no-warnings src/experiments/nmi-enable-after-flag.ts <from> <to>
 */
import { Run } from '../run.ts';
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';

const [from = 1, to = 400] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const nes = run.m.nes as unknown as { line: number; frame: number; cpu: { cycles: number }; vblank: boolean };
let ctrl = 0;
let lastPc = 0;
run.m.hooks.exec = (pc) => (lastPc = pc);
run.m.hooks.write = (a, v) => {
  if (a >= 0x2000 && a < 0x4000 && (a & 7) === 0) {
    if (v & 0x80 && !(ctrl & 0x80) && nes.line >= 241 && nes.line < 261) {
      const flagAt = nes.frame * FRAME_CYCLES + 241 * (341 / 3) + 1 / 3;
      // The write lands on the instruction's last cycle (STA abs: the 4th).
      const gap = nes.cpu.cycles + 3 - flagAt;
      console.log(`movie frame ${run.frame}: $${lastPc.toString(16)} turns the NMI on ${gap.toFixed(1)} cycles after the flag (line ${nes.line}), flag ${nes.vblank ? 'still up' : 'read down'}`);
    }
    ctrl = v;
  }
};
run.to(to);
