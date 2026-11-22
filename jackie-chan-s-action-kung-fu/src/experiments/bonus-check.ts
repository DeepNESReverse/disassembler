/**
 * A bonus stage against its decoded map (STATUS §7): bonus-try.ts's way in (`$71` = 4, `$E0` =
 * stage) from movie frame 2000, right held; on every 4th frame of play the picture's tiles (lines
 * 0-231, every 8th) are compared with the map (level.ts) at the camera `$7A:$5F` taken modulo
 * `wrap` pages (none: as is). Prints the tiles that match.
 *   node --experimental-strip-types --no-warnings src/experiments/bonus-check.ts <stage hex> [wrap pages]
 */
import { decodeMap, entryOfArea, header } from '../level.ts';
import { runNear } from '../state-cache.ts';

const stage = parseInt(process.argv[2], 16);
const wrap = Number(process.argv[3] ?? 0);
const h = header(entryOfArea(stage));
const map = decodeMap(h, h.lastPage + 1);
const run = runNear(2000);
run.to(2000);
const m = run.m;
m.ram[0xe0] = stage;
m.ram[0x71] = 4;
m.ram[0x72] = 0;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
let tiles = 0;
let same = 0;
let frames = 0;
let prevX = 0;
for (let i = 1; i <= 2400; i++) {
  m.frame(0x80);
  const camX = m.ram[0x7a] * 256 + m.ram[0x5f];
  if (m.ram[0xc5] !== stage || m.ram[0x71] !== 2 || (m.lineMask[100] & 0x08) === 0 || m.ram[0x7a] >= 0x80) {
    prevX = camX;
    continue;
  }
  if (i % 4 === 0) {
    frames++;
    for (let line = 0; line < 232; line += 8) {
      const px0 = m.lineX[line];
      const wx = prevX + (((px0 - prevX) % 256) + 384) % 256 - 128;
      const mx = wrap ? wx % (wrap * 256) : wx;
      const py = m.lineY[line] % 240;
      if (py % 8) continue;
      for (let sx = 8 - (px0 & 7); sx + 8 <= 256; sx += 8) {
        const tx = (mx + sx) >> 3;
        if (tx >= map.w) continue;
        const p = (px0 + sx) & 511;
        const b = ppu.bank(p >> 8);
        tiles++;
        if (ppu.vram[b + (py >> 3) * 32 + ((p & 255) >> 3)] === map.tiles[(py >> 3) * map.w + tx]) same++;
      }
    }
  }
  prevX = camX;
}
console.log(`stage $${stage.toString(16)} wrap ${wrap || 'none'}: ${frames} frames, ${same} of ${tiles} tiles match (${((100 * same) / tiles).toFixed(1)} %), last camera x ${prevX}`);
