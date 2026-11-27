/**
 * Every area drawn whole from the cartridge (level.ts) → out/levels/<area hex>.png: 16 px a column,
 * 240 px high as on screen (the 13 metatile rows from y 32; above them the backdrop), the background
 * CHR at $1000, the palette the game loads for the area.
 *   node --experimental-strip-types --no-warnings src/render.ts [area hex …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { AREAS, area, bgAt, chr, palette, tileAt, type Area } from './level.ts';

/** Draw an area; each column with the palette it is seen under (`bgAt`: an area object may turn the
 * background colour part way, 3-1's night and snow). `pal` forces one palette for all. */
export function drawArea(a: Area, pal?: Uint8Array) {
  const width = a.columns.length * 16;
  const height = 240;
  const pixels = new Uint32Array(width * height);
  const pals = new Map<number, Uint8Array>();
  const palOf = (col: number) => {
    if (pal) return pal;
    const bg = bgAt(a, col);
    if (!pals.has(bg)) pals.set(bg, palette(a, bg));
    return pals.get(bg)!;
  };
  for (let ty = 0; ty < 30; ty++) {
    for (let tx = 0; tx < a.columns.length * 2; tx++) {
      const pal = palOf(tx >> 1);
      const { tile, palette: p } = tileAt(a, tx, ty);
      for (let y = 0; y < 8; y++) {
        const lo = tile < 0 ? 0 : chr[0x1000 + tile * 16 + y];
        const hi = tile < 0 ? 0 : chr[0x1000 + tile * 16 + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[(c ? pal[p * 4 + c] : pal[0]) & 0x3f];
        }
      }
    }
  }
  return { pixels, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const wanted = process.argv.slice(2).map((h) => parseInt(h, 16));
  mkdirSync('out/levels', { recursive: true });
  for (const byte of wanted.length ? wanted : AREAS) {
    const a = area(byte);
    const { pixels, width, height } = drawArea(a);
    const name = byte.toString(16).padStart(2, '0');
    writeFileSync(`out/levels/${name}.png`, encodePng(pixels, width, height, 1));
    console.log(`area $${name} (${a.type}): ${a.columns.length} columns, end mark at ${a.endColumn}, ${JSON.stringify(a.header)}`);
  }
}
