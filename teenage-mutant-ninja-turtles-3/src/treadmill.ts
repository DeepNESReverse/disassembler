/**
 * The hall's treadmill unrolled (area 8, Scene 6; STATUS §4). While the camera stands at x 3 040 the
 * walls' band (frame lines 2-95) runs on by the object at `$A93F` (its 8.8 place `$0393:$0392`,
 * its speed `$0395:$0394` up to 2 px a frame), looping 256 px of the nametables, while the floor
 * (lines 96-191) keeps the camera: the game plays a stretch of the hall it never draws.
 *
 * From the run: per frame, how far the walls' band is ahead of the floor (line 40's scroll minus
 * line 150's, unwrapped by 256) -> out/levels/treadmill.json { page, area, x0, d, from, to, t }:
 * the field's x on the map then (x0), the frames the band runs (from-to), its way per frame (t) and
 * in all (d). And the map with the stretch laid out -> out/levels/08-unrolled.png: the map to x0,
 * then the walls' 256 px over and over for d px (as the band shows them: checked against the run),
 * then the rest of the map d px on.
 *   node --experimental-strip-types --no-warnings src/treadmill.ts
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';
import { area, cameraOf, tileAt } from './level.ts';
import { drawArea } from './render.ts';
import { pageOf } from './maps.ts';
import { seen } from './seen.ts';

const AREA = 8;
const WALLS = 40;
const FLOOR = 150;
const run = new Run();
const m = run.m;
const a = area(AREA);
run.to(59000);
const offsets: number[] = [];
let unwrapped = 0;
let last = 0;
let from = -1;
let to = -1;
let x0 = 0;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) for (let n = 0; n < 4; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
};
let checked = 0;
let agree = 0;
let agreeHeld = 0;
for (let f = 59001; f <= 63100; f++) {
  const prev = m.ram.slice();
  run.to(f);
  const o = (((m.lineX[WALLS] - m.lineX[FLOOR]) % 256) + 256) % 256;
  let d = o - last;
  if (d > 128) d -= 256;
  if (d < -128) d += 256;
  last = o;
  unwrapped += d;
  if (unwrapped !== 0 && from < 0) {
    from = f;
    const c = cameraOf(a, prev);
    x0 = c.x + (((((m.lineX[FLOOR] - c.x) % 256) + 384) % 256) - 128);
  }
  if (from >= 0 && d !== 0) to = f;
  offsets.push(unwrapped);
  // The walls the band shows against the loop: tile (x0 + ((t + sx) mod 256), y) of the map.
  if (from >= 0 && (f - from) % 250 === 0) {
    for (let sy = 20; sy < 92; sy += 8)
      for (let sx = 4; sx < 252; sx += 8) {
        const px = (m.lineX[sy] + sx) & 511;
        const n = px >> 8;
        const shown = nt[n * 0x400 + (sy >> 3) * 32 + ((px & 255) >> 3)];
        const want = tileAt(a, (x0 + ((((m.lineX[sy] + sx - x0) % 256) + 256) % 256)) >> 3, sy >> 3);
        // The other reading: the nametables hold the map around the camera, x = the plane's x mod 512.
        const near = x0 - 248 + ((((px - (x0 - 248)) % 512) + 512) % 512);
        const held = tileAt(a, near >> 3, sy >> 3);
        // Tile rows 5-6: the doors the game redraws on the way (src/experiments/nt-writes.ts).
        if ((sy >> 3) === 5 || (sy >> 3) === 6) continue;
        checked++;
        if (want && want.tile === shown) agree++;
        if (held && held.tile === shown) agreeHeld++;
      }
  }
}
// The field follows the walls' way frame by frame. As the treadmill stops (movie frame 62 377) the
// game puts the walls back on the floor's scroll in one jump (line 40 from x 91 to 226,
// src/experiments/treadmill-seam.ts), a jump of the walls inside its own frame; on the map the
// hall after the stretch lies `d` on, the first multiple of 256 at or past the walls' farthest
// point, so the loop meets the hall in phase and the field jumps there with the walls.
const raw = offsets.slice(from - 59001, to - 59001 + 1);
const far = Math.max(...raw);
const d = Math.ceil(far / 256) * 256;
const t = raw.slice(0, -1).concat([d]);
console.log(
  `the walls run on movie frames ${from}-${to}: ${far} px at the farthest, ${raw[raw.length - 1]} px after the jump back; the hall after lies ${d} px on (${d / 256} × 256); the field at x ${x0}`,
);
console.log(`the walls shown against the loop: ${agree} of ${checked} tiles agree; against the map around the camera (x mod 512): ${agreeHeld}`);
writeFileSync('out/levels/treadmill.json', JSON.stringify({ page: pageOf(AREA), area: AREA, x0, d, from, to, t }) + '\n');

// The map unrolled: the drawn map (seen.ts's box) with the loop laid out from x0 for d px.
const box = seen()[AREA];
const base = drawArea(AREA, run.m.cart.chr);
const lx = x0 - box.x;
const W = base.width + d;
const H = base.height;
const out = new Uint32Array(W * H);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let sx: number;
    if (x < lx) sx = x;
    else if (x < lx + d + 256) sx = lx + ((x - lx) & 255);
    else sx = x - d;
    out[y * W + x] = base.pixels[y * base.width + sx];
  }
writeFileSync(`out/levels/${String(AREA).padStart(2, '0')}-unrolled.png`, encodePng(out, W, H, 1));
console.log(`out/levels/08-unrolled.png: ${W} × ${H}`);
