/**
 * Every area drawn whole from the cartridge (level.ts) → out/levels/area-<nn>.png: the area's tiles,
 * quarters, background CHR banks and palette as the cartridge gives them; `ALL=1` draws all 30 rows
 * (HUD and status bar rows too), else the field's rows 4-23.
 *   node --experimental-strip-types --no-warnings src/render.ts [area hex …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { AREAS, CHR, field, type Field } from './level.ts';

export function drawField(f: Field, opts: { palette?: Uint8Array; all?: boolean } = {}) {
  const palette = opts.palette ?? f.palette;
  const r0 = opts.all ? 0 : f.rowFrom;
  const r1 = opts.all ? 30 : f.rowTo;
  const width = f.width;
  const height = (r1 - r0) * 8;
  const pixels = new Uint32Array(width * height);
  for (let ty = r0; ty < r1; ty++) {
    for (let tx = 0; tx < f.cols; tx++) {
      const tile = f.tiles[ty * f.cols + tx];
      const q = f.quarters[ty * f.cols + tx];
      const base = f.chr[tile >> 6] * 0x400 + (tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = CHR[base + y];
        const hi = CHR[base + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          pixels[((ty - r0) * 8 + y) * width + tx * 8 + x] = NES_RGB[(c ? palette[q * 4 + c] : palette[0]) & 0x3f];
        }
      }
    }
  }
  return { width, height, pixels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2).map((h) => parseInt(h, 16));
  mkdirSync('out/levels', { recursive: true });
  for (let a = 0; a < AREAS; a++) {
    if (want.length && !want.includes(a)) continue;
    const f = field(a);
    const { width, height, pixels } = drawField(f, { all: !!process.env.ALL });
    writeFileSync(`out/levels/area-${a.toString(16).padStart(2, '0')}.png`, encodePng(pixels, width, height, 1));
    console.log(`area ${a.toString(16)}: ${f.kind}, ${f.width} px, chr ${f.chr.map((b) => b.toString(16)).join(' ')}`);
  }
}
