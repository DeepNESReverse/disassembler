// §40: how much the title's split may land off and still draw the same — the built ROM's title drawn by the PPU
// itself (its own frame, not the capture) with the event line moved, saved as runs/split-slack/<line>.png to be
// compared with the converter's preview (runs/edit-title/preview.png). FCEUX's IRQ may fire a line or two off
// ours; the seam row's tiles are alike in both banks, so any landing inside that row must give the same picture.
//   node --experimental-strip-types --no-warnings src/experiments/title-split-slack.ts [from to]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { SCREENS, screenRun } from '../screen/t2-screens.ts';
import { hookTitleSplit } from '../screen/title-split.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const s = SCREENS.title, split = s.split!;
const [from, to] = (process.argv.slice(2).length ? process.argv.slice(2) : ['122', '134']).map(Number);
const rom = new Uint8Array(readFileSync('out/t2-boss-screens.nes'));
mkdirSync('runs/split-slack', { recursive: true });
for (let line = from; line <= to; line++) {
  const m = new Machine(rom);
  hookTitleSplit(m, { line, bank: split.bank });
  screenRun({ ...s }, m);
  const px = (m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels;
  writeFileSync(`runs/split-slack/${line}.png`, encodePng(px, 256, 240, 1));
}
console.log(`runs/split-slack/${from}-${to}.png`);
