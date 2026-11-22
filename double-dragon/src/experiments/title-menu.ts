/**
 * The title menu as the game draws it with nobody at the pad (STATUS §2): power-on, Start on frame 300 (and Selects after it), a
 * still every `EVERY` frames to runs/title/, and the menu cell `$0527` (Select steps it, `$E2C9`).
 *   node --experimental-strip-types --no-warnings src/experiments/title-menu.ts [frames, 600] [select presses]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const n = Number(process.argv[2] ?? 600);
const selects = Number(process.argv[3] ?? 0);
const EVERY = Number(process.env.EVERY ?? 100);
mkdirSync('runs/title', { recursive: true });
const m = new Machine(romFile());
for (let f = 1; f <= n; f++) {
  // Start (8) on frame 300; then Select (4) on frames 400, 410, … `selects` times.
  const pad = f === 300 ? 8 : f >= 400 && f < 400 + 10 * selects && f % 10 === 0 ? 4 : 0;
  m.frame(pad, 0);
  if (f % EVERY === 0 || f === n) {
    writeFileSync(`runs/title/t-${f}.png`, encodePng(m.ppu.pixels, 256, 240, 1));
    console.log(`frame ${f}: $0527 ${m.ram[0x527]} $30 ${m.ram[0x30]} $3D ${m.ram[0x3d]}`);
  }
}
