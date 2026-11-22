/**
 * Into a bonus stage without the item (STATUS §7): from movie frame `from` of the run, the game mode
 * `$71` = 4 (`$FC5E`, the starfield `$29`, then the stage `$E0`) is set as `$DDBA` sets it after a
 * kind 5-7 pickup, with `$E0` = the stage. Then `frames` frames with `pad` held (default right);
 * stills every 60 frames to runs/bonus-<stage>/, and the area cells when they change.
 *   node --experimental-strip-types --no-warnings src/experiments/bonus-try.ts <stage hex> [from] [frames] [pad]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { runNear } from '../state-cache.ts';

const stage = parseInt(process.argv[2], 16);
const from = Number(process.argv[3] ?? 2000);
const frames = Number(process.argv[4] ?? 1800);
const pad = Number(process.argv[5] ?? 0x80);
const dir = `runs/bonus-${stage.toString(16)}`;
mkdirSync(dir, { recursive: true });
const run = runNear(from);
run.to(from);
const m = run.m;
m.ram[0xe0] = stage;
m.ram[0x71] = 4;
m.ram[0x72] = 0;
m.nes.beforeVblank = () => {
  m.nes.buttons = pad;
};
let last = '';
let maxX = 0;
let maxY = 0;
for (let i = 1; i <= frames; i++) {
  m.frame(pad);
  const cells = [0x71, 0x72, 0xc5, 0x75, 0x76, 0x21, 0x22, 0x78, 0x79, 0x7a, 0x7b].map((a) => m.ram[a].toString(16).padStart(2, '0')).join(' ');
  if (cells !== last) console.log(`+${i}: $71 $72 $C5 $75 $76 $21 $22 $78 $79 $7A $7B = ${cells}`);
  last = cells;
  maxX = Math.max(maxX, m.ram[0x7a] < 0x80 ? m.ram[0x7a] * 256 + m.ram[0x5f] : 0);
  maxY = Math.max(maxY, m.ram[0x7b] * 256 + m.ram[0x63]);
  if (i % 60 === 0) writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`camera reached x ${maxX}, y ${maxY}`);
