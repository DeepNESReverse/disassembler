/**
 * Every pad read ($4016 strobe and the bits) between two movie frames, with the frame, the line and
 * the buttons this NES holds then:
 *   node --experimental-strip-types --no-warnings src/experiments/pad-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const m = run.m;
const nes = m.nes as unknown as { scanline?: number; line?: number; buttons: number };
let pc = 0;
m.hooks.exec = (p) => (pc = p);
m.hooks.write = (a, v) => {
  if (a === 0x4016 && v === 1) console.log(`frame ${run.frame + 1} strobe at $${pc.toString(16)} line ${nes.scanline ?? nes.line} buttons ${nes.buttons.toString(16)}`);
};
run.to(to);
