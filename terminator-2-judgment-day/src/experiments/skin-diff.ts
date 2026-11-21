/**
 * §39: does the boss skin change the game, or only the picture? Plays the run on the plain ROM and on
 * skinRom() side by side and prints the first frame their RAM differs (OAM page and the drawer's own
 * scratch left out), then the same screens as skin-try.ts from the plain ROM -> runs/skin-plain.png.
 *   KEEP=0,1,2,3 node --experimental-strip-types --no-warnings src/experiments/skin-diff.ts [last]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { skinRom } from './skin-try.ts';

const last = Number(process.argv[2] ?? 2700);
const a = new Run(new Machine(romFile())), b = new Run(new Machine(skinRom()));
const shots = [1530, 1545, 1607, 1725, 1803, 2640];
const pics: Uint32Array[] = [];
let first = -1;
const skip = (i: number) => (i >= 0x200 && i < 0x300) || (i >= 0x80 && i < 0x100 && [0x89, 0x8a, 0x8c, 0x93, 0x94, 0x7c, 0x7a].includes(i)) || (i >= 0x548 && i < 0x568);
for (let f = 2; f <= last; f++) {
  a.to(f); b.to(f);
  if (shots.includes(f)) pics.push(Uint32Array.from(a.m.ppu.pixels.subarray(0, WIDTH * 240)));
  if (first < 0) {
    const d: string[] = [];
    for (let i = 0; i < 0x800; i++) if (!skip(i) && a.m.ram[i] !== b.m.ram[i]) d.push(`$${i.toString(16)} ${a.m.ram[i].toString(16)}/${b.m.ram[i].toString(16)}`);
    if (d.length) { first = f; console.log(`first difference at frame ${f}: ${d.slice(0, 20).join(', ')}`); }
  }
}
if (first < 0) console.log(`RAM the same through frame ${last} (the skin changes only the picture)`);
const cols = 3, W = 256, H = 240, out = new Uint32Array(cols * W * 2 * H);
pics.forEach((s, i) => {
  const ox = (i % cols) * W, oy = Math.floor(i / cols) * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[(oy + y) * cols * W + ox + x] = s[y * WIDTH + x];
});
writeFileSync('runs/skin-plain.png', encodePng(out, cols * W, 2 * H, 2));
