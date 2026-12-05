/**
 * Every chapter's map drawn whole from the cartridge (level.ts): `out/levels/chapter-<n>.png`, 1:1,
 * 2048 × 1152 px, the background only, with the chapter's palette and its background tiles as the
 * load unpacks them (the animated tiles `$00`, `$01`, `$0A`, `$0B` as unpacked).
 *   node --experimental-strip-types --no-warnings src/render.ts [chapter 1-5 …]   (none: every one)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CHAPTERS, decodeMap, unpackChr, type Chapter, type MapData } from './level.ts';

/** Pixels of a decoded map with 4 KB of background tiles and a 16-byte palette. */
export function draw(m: MapData, chr: Uint8Array, palette: number[], x0 = 0, y0 = 0, w = m.w * 8, h = m.h * 8) {
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const wx = x0 + x;
      const wy = y0 + y;
      const i = (wy >> 3) * m.w + (wx >> 3);
      const base = m.tiles[i] * 16 + (wy & 7);
      const bit = 7 - (wx & 7);
      const v = ((chr[base] >> bit) & 1) | (((chr[base + 8] >> bit) & 1) << 1);
      px[y * w + x] = NES_RGB[(v ? palette[m.pal[i] * 4 + v] : palette[0]) & 0x3f];
    }
  return { w, h, px };
}

export const chapterFile = (c: Chapter) => `chapter-${c.index + 1}.png`;

export function renderChapter(c: Chapter, x0 = 0, y0 = 0, w?: number, h?: number) {
  return draw(decodeMap(c), unpackChr(c), c.palette, x0, y0, w, h);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = new Set(process.argv.slice(2).map(Number));
  for (const c of CHAPTERS) {
    if (want.size && !want.has(c.index + 1)) continue;
    const { w, h, px } = renderChapter(c);
    writeFileSync(`out/levels/${chapterFile(c)}`, encodePng(px, w, h, 1));
    console.log(`${c.title}: ${w}×${h} → out/levels/${chapterFile(c)}`);
  }
}
