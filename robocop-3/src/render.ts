/**
 * Every map drawn whole from the cartridge (level.ts) → out/levels/<id>.png, each screen with the
 * CHR and palette the game showed it with (looks.ts → out/levels/looks.json; a screen the run never
 * showed takes the nearest shown one's). The maps are the levels' entries 0 and the side areas
 * (entries 1); entries 2 and level 4's 1 start inside their level's entry 0 (STATUS §4) and are
 * not drawn apart.
 *   node --experimental-strip-types --no-warnings src/render.ts [id …]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { ROWS, chr, mapData, tileAt, type MapData } from './level.ts';

export const MAPS = ['l1a0', 'l1a1', 'l2a0', 'l2a1', 'l3a0', 'l4a0', 'l5a0'];

type Look = { chr: number; palette: number[] };
const looks: Record<string, Record<string, Look>> = JSON.parse(
  readFileSync(new URL('../out/levels/looks.json', import.meta.url), 'utf8'),
);

export const mapOf = (id: string) => mapData(Number(id[1]), Number(id[3]));

/** The look of each screen of a map, by page. */
export function screenLooks(id: string, d: MapData): Look[] {
  const own = looks[id] ?? {};
  const shown = Object.keys(own).map(Number);
  return Array.from({ length: d.width }, (_, p) => {
    if (own[p]) return own[p];
    const near = shown.reduce((b, q) => (Math.abs(q - p) < Math.abs(b - p) ? q : b));
    return own[near];
  });
}

export function drawMap(id: string) {
  const d = mapOf(id);
  const per = screenLooks(id, d);
  const width = d.width * 256;
  const height = ROWS * 8;
  const pixels = new Uint32Array(width * height);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < d.width * 32; tx++) {
      const { tile, palette } = tileAt(d, tx, ty);
      const { chr: bank, palette: pal } = per[tx >> 5];
      const at = bank + tile * 16;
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
  mkdirSync('out/levels', { recursive: true });
  const ids = process.argv.length > 2 ? process.argv.slice(2) : MAPS;
  for (const id of ids) {
    const { pixels, width, height } = drawMap(id);
    writeFileSync(`out/levels/${id}.png`, encodePng(pixels, width, height, 1));
    const d = mapOf(id);
    console.log(`${id}: ${d.width} screens, ${width} × ${height}, base PRG ${d.base.toString(16)}`);
  }
}
