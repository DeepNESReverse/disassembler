/**
 * Every map drawn whole from the cartridge (level.ts) -> out/levels/<nn>.png: the map's own CHR
 * (`$C133`, 4 KB), each screen with the palette the run showed it with most (looks.ts →
 * out/levels/looks.json); a screen the run never showed takes the nearest shown screen's, and a map
 * the run never entered the 16 bytes of its data block.
 *   node --experimental-strip-types --no-warnings src/render.ts [map …]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { MAPS, chr, mapData, tileAt } from './level.ts';

type Looks = Record<string, Record<string, { palette: number[] }>>;
const LOOKS = new URL('../out/levels/looks.json', import.meta.url).pathname;
const looks: Looks = existsSync(LOOKS) ? JSON.parse(readFileSync(LOOKS, 'utf8')) : {};

/** The palette of each screen of a map (index sy * width + sx), as the run showed it. */
export function screenPalettes(map: number): number[][] {
  const d = mapData(map);
  const own = looks[map.toString(16).padStart(2, '0')] ?? {};
  const shown = Object.keys(own).map(Number);
  return Array.from({ length: d.width * d.height }, (_, i) => {
    if (own[i]) return own[i].palette;
    if (!shown.length) return d.palette;
    const [sx, sy] = [i % d.width, Math.floor(i / d.width)];
    const near = shown.reduce((b, j) => {
      const dj = Math.abs((j % d.width) - sx) + Math.abs(Math.floor(j / d.width) - sy);
      const db = Math.abs((b % d.width) - sx) + Math.abs(Math.floor(b / d.width) - sy);
      return dj < db ? j : b;
    });
    return own[near].palette;
  });
}

/** `whole`: one palette for the whole map (a frame's); otherwise each screen its own (screenPalettes). */
export function drawMap(map: number, whole?: number[], banks?: number[]) {
  const d = mapData(map);
  const perScreen = whole ? null : screenPalettes(map);
  const slots = banks ?? [0, 1, 2, 3].map((i) => (d.chrBank + i) * 0x400);
  const width = d.width * 256;
  const height = d.height * 240;
  const pixels = new Uint32Array(width * height);
  for (let ty = 0; ty < d.height * 30; ty++) {
    for (let tx = 0; tx < d.width * 32; tx++) {
      const { tile, palette } = tileAt(d, tx, ty);
      const pal = perScreen ? perScreen[Math.floor(ty / 30) * d.width + (tx >> 5)] : whole!;
      const at = slots[tile >> 6] + (tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[at + y];
        const hi = chr[at + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c === 0 ? pal[0] : pal[palette * 4 + c];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { pixels, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const wanted = process.argv.slice(2).map((s) => parseInt(s, 16));
  const list = wanted.length ? wanted : [...Array(MAPS).keys()];
  mkdirSync('out/levels', { recursive: true });
  for (const map of list) {
    const d = mapData(map);
    const hex = (v: number, w = 2) => v.toString(16).padStart(w, '0');
    const { pixels, width, height } = drawMap(map);
    writeFileSync(`out/levels/${hex(map)}.png`, encodePng(pixels, width, height, 1));
    console.log(
      `map ${hex(map)}: ${d.width}x${d.height} screens, ${d.metatiles} metatiles, chr ${hex(d.chrBank)}, prg bank ${hex(d.prgBank)}, block prg ${hex(d.at, 5)}${d.wide ? ', wide' : ''}, unknown ${hex(d.unknown, 4)}, screens ${[...new Set(d.screenMap)].length}`,
    );
  }
}
