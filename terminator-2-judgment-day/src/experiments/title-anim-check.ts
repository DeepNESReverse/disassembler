// §40: the title's animation on the headless NES, played as the boss script plays it (src/screen/title-anim.ts:
// tiles into CHR, the attribute table through the NMI's palette upload), from the built ROM with the split hooked;
// each frame shown for a while, the PPU's own picture saved to runs/anim-check/NN.png for comparing with the
// converter's preview of that frame (runs/edit-title/anim-NN/preview.png).
//   node --experimental-strip-types --no-warnings src/experiments/title-anim-check.ts [frames…]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { SCREENS, screenRun } from '../screen/t2-screens.ts';
import { hookTitleSplit } from '../screen/title-split.ts';
import { hookTitleAnim, type Anim } from '../screen/title-anim.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const anim = JSON.parse(readFileSync('runs/edit-title/anim.json', 'utf8')) as Anim;
const which = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : anim.frames.map((_, n) => n);
const rom = new Uint8Array(readFileSync('out/t2-boss-screens.nes'));
mkdirSync('runs/anim-check', { recursive: true });
const s = SCREENS.title;
for (const n of which) {
  const m = new Machine(rom);
  hookTitleSplit(m, s.split!);
  // The frame wanted from the title's first NMIs on; a few frames later both halves of the table are in.
  hookTitleAnim(m, anim, () => n);
  screenRun({ ...s }, m);
  const px = (m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels;
  writeFileSync(`runs/anim-check/${String(n).padStart(2, '0')}.png`, encodePng(px, 256, 240, 1));
}
console.log(`runs/anim-check: ${which.length} frames`);
