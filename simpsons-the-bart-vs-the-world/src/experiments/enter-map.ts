/**
 * Enter a map the run never enters: on movie frame 138 the game copies the junk's entry (PRG
 * $2EEDE, 11 bytes: 6 to `$54-$59`, then the map and the camera to `$06CD-$06D1`, `$F1F2`); here the
 * pointer `$06/$07` is moved to another entry of the same table (`<entry PRG offset hex>`), and the
 * game runs on with no pads. Pictures beside the decoded map (frame-vs-map's layout) at a few frames
 * after: runs/enter/<entry>-<n>.png, and the frame's camera.
 *   node --experimental-strip-types --no-warnings src/experiments/enter-map.ts <entry hex> [frames…]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { drawMap } from '../render.ts';

const entry = parseInt(process.argv[2], 16);
const at = (process.argv.slice(3).length ? process.argv.slice(3) : ['60', '120', '240']).map(Number);
const JUNK = 0x2eede;
mkdirSync('runs/enter', { recursive: true });
const run = new Run();
run.to(130);
const m = run.m;
let done = false;
m.hooks.exec = (pc) => {
  if (done || pc !== 0xf1f2) return;
  const ptr = m.ram[6] | (m.ram[7] << 8);
  const moved = ptr + (entry - JUNK);
  m.ram[6] = moved & 0xff;
  m.ram[7] = moved >> 8;
  done = true;
  console.log(`entry pointer $${ptr.toString(16)} -> $${moved.toString(16)} (prg ${m.prgOffset(moved).toString(16)})`);
};
// From here the pads are nobody's: the run's would steer another map.
(run as unknown as { pads: number[] }).pads = run.pads.map((p, i) => (i < 131 ? p : 0));
let last = 130;
for (const n of at.sort((a, b) => a - b)) {
  run.to(130 + n);
  last = 130 + n;
  const r = m.ram;
  const cx = (r[0x6d1] << 8) | r[0x6d0];
  const cy = (r[0x6cf] << 8) | r[0x6ce];
  const map = r[0x6cd];
  const whole = drawMap(map, [...m.ppu.palette.slice(0, 16)]);
  const out = new Uint32Array(WIDTH * 2 * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      out[y * WIDTH * 2 + x] = m.ppu.pixels[y * WIDTH + x];
      const wx = cx + x;
      const wy = cy + y;
      out[y * WIDTH * 2 + WIDTH + x] = wx < whole.width && wy < whole.height ? whole.pixels[wy * whole.width + wx] : 0xff000000;
    }
  }
  writeFileSync(`runs/enter/${entry.toString(16)}-${n}.png`, encodePng(out, WIDTH * 2, HEIGHT, 1));
  console.log(`+${n}: map ${map.toString(16)} camera ${cx},${cy}`);
}
console.log(`ran to ${last}`);
