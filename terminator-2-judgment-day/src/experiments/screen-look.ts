// A still screen as the game shows it: the picture, the background's tiles used (unique), the palettes, the CHR
// banks, and the sprites over it. node --experimental-strip-types --no-warnings src/experiments/screen-look.ts frame [out.png]
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
const f = Number(process.argv[2]);
const run = new Run(); run.to(f);
const snap = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array; palette: Uint8Array } }).snapshot();
const nt = snap.nametables;
const tiles = new Set<number>(); let blank = 0;
for (let i = 0; i < 960; i++) { tiles.add(nt[i]); }
const sprites = Array.from({ length: 64 }, (_, i) => run.m.ram[0x200 + i * 4]).filter((y) => y < 0xef).length;
console.log(`frame ${f}: ${tiles.size} unique tiles in the first nametable, ${sprites} sprites on screen; BG palettes ${Array.from(snap.palette.subarray(0, 16), (v) => v.toString(16).padStart(2, '0')).join(' ')}; banks B1-B6 ${Array.from(run.m.ram.subarray(0xb1, 0xb7), (v) => v.toString(16)).join(' ')}`);
void blank;
writeFileSync(process.argv[3] ?? 'runs/screen.png', encodePng(Uint32Array.from(run.m.ppu.pixels.subarray(0, WIDTH * 240)), 256, 240, 2));
