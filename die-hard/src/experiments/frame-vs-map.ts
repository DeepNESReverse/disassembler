/**
 * A frame of the game beside the same place of the decoded map, to compare colours by eye; and the
 * palette buffer `$0120-$012F` FCEUX's RAM held on that frame (the capture), against the PPU's here.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-vs-map.ts <frame> [out runs/frame-vs-map.png]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';
import { readCapture } from '../capture.ts';
import { floor } from '../level.ts';
import { drawFloor, toRgb } from '../render.ts';

const at = Number(process.argv[2]);
const out = process.argv[3] ?? 'runs/frame-vs-map.png';
const hex = (a: ArrayLike<number>) => Array.from(a, (v) => v.toString(16).padStart(2, '0')).join(' ');
for (const c of readCapture()) if (c.frame === at) console.log(`FCEUX $0120: ${hex(c.ram.subarray(0x120, 0x130))}`);
const run = new Run();
run.to(at);
const r = run.m.ram;
console.log(`here  PPU:   ${hex(run.m.ppu.palette.subarray(0, 16))}`);
const f = floor(r[0x497]);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const jx = r[0xa1] + 256 * r[0xa2];
const jy = r[0xa3] + 240 * r[0xa4];
const camX = jx - mod(jx - run.m.lineX[0], 256);
const camY = jy - mod(jy - run.m.lineY[0], 240);
const map = drawFloor(f);
const rgb = toRgb(map.idx);
const px = new Uint32Array(512 * 240);
for (let y = 0; y < 240; y++)
  for (let x = 0; x < 256; x++) {
    px[y * 512 + x] = run.m.ppu.pixels[y * 256 + x] & 0xffffff;
    const mx = camX + x, my = camY + y;
    px[y * 512 + 256 + x] = mx >= 0 && my >= 0 && mx < map.w && my < map.h ? rgb[my * map.w + mx] : 0;
  }
writeFileSync(out, encodePng(px, 512, 240, 2));
console.log(`floor ${r[0x497]}, camera ${camX},${camY} -> ${out}`);
