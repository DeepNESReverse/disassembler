/**
 * The treadmill's walls are a 256 px loop of the map: on four frames of it, every sampled tile of
 * the walls' band (tile rows 2-11 but the doors' 5-6) against the map's tile at
 * B + ((the plane's x - B) mod 256), for each base B: the bases that agree on all (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/treadmill-loop.ts
 */
import { Run } from '../run.ts';
import { area, tileAt } from '../level.ts';
const a = area(8);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) for (let n = 0; n < 4; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
};
const frames = [60100, 60600, 61300, 62000];
const score = new Map<number, number>();
let all = 0;
for (const f of frames) {
  run.to(f);
  for (let sy = 20; sy < 92; sy += 8) {
    if ((sy >> 3) === 5 || (sy >> 3) === 6) continue;
    for (let sx = 4; sx < 252; sx += 8) {
      const px = (m.lineX[sy] + sx) & 511;
      const shown = nt[(px >> 8) * 0x400 + (sy >> 3) * 32 + ((px & 255) >> 3)];
      all++;
      for (let B = 2560; B < 3584; B += 8) {
        const w = B + ((((px - B) % 256) + 256) % 256);
        const t = tileAt(a, w >> 3, sy >> 3);
        if (t && t.tile === shown) score.set(B, (score.get(B) ?? 0) + 1);
      }
    }
  }
}
console.log(all, [...score].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([b, n]) => `${b}:${n}`).join(' '));
