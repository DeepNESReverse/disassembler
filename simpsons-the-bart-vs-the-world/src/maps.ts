/**
 * The maps the page shows (its levels) in the game's order, as the run enters them (STATUS §3),
 * then the maps the run never enters (STATUS §6). Map $0A is left out: the game itself draws it as
 * noise (STATUS §6). The names are what the maps show.
 *
 * Three levels are two maps glued where the game itself lays them in one world (STATUS §8: the sprite
 * drawer's camera `$56-$59` less the map's camera): the Great Wall's further part (map $F) at 4608, 480
 * in the world of map $E, the ship (map 4) at 0, 1440 under the rigging (map 3), the cave (map 6) at
 * 3072, 480 under the lake (map 5). Where two glued maps overlap, a screen is drawn from the map the
 * run showed it in; shown in both or in neither, from the one with more colours (the other is blank
 * there) — the overlaps agree elsewhere (src/experiments/glue-overlap.ts).
 *   placeOf(map) → { n, dx, dy }: the page level of a map, and map = the map's own coordinates (its
 *   camera's: STATUS §5) + (dx, dy)
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json for the page,
 *   and the glued levels' pictures out/levels/<a>-<b>.png
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { mapData } from './level.ts';

type Piece = { map: number; x: number; y: number };
const one = (map: number): Piece[] => [{ map, x: 0, y: 0 }];
export const LEVELS: { pieces: Piece[]; label: string; run: boolean }[] = [
  { pieces: one(0x0d), label: 'China — the junk', run: true },
  { pieces: [{ map: 0x0e, x: 0, y: 0 }, { map: 0x0f, x: 4608, y: 480 }], label: 'China — the Great Wall', run: true },
  { pieces: one(0x15), label: 'China — the Wall’s end', run: true },
  { pieces: one(0x0c), label: 'North Pole — the ice caves', run: true },
  { pieces: one(0x0b), label: 'North Pole — the shaft and the igloos', run: true },
  { pieces: one(0x00), label: 'Egypt — the pyramid', run: true },
  { pieces: one(0x01), label: 'Egypt — the desert', run: true },
  { pieces: one(0x02), label: 'Egypt — the Sphinx', run: true },
  { pieces: one(0x12), label: 'Egypt — the fakir', run: true },
  { pieces: [{ map: 0x03, x: 0, y: 0 }, { map: 0x04, x: 0, y: 1440 }], label: 'Hollywood — the ship and its rigging', run: true },
  { pieces: [{ map: 0x05, x: 0, y: 0 }, { map: 0x06, x: 3072, y: 480 }], label: 'Hollywood — the lake at night and the cave', run: true },
  { pieces: one(0x07), label: 'Hollywood — the wall of tombstones', run: true },
  { pieces: one(0x08), label: 'Hollywood — the room from above', run: true },
  { pieces: one(0x09), label: 'Hollywood — the studio', run: true },
  { pieces: one(0x10), label: 'Not on the run’s way — map $10', run: false },
  { pieces: one(0x11), label: 'Not on the run’s way — map $11', run: false },
  { pieces: one(0x13), label: 'Not on the run’s way — map $13', run: false },
  { pieces: one(0x14), label: 'Not on the run’s way — map $14', run: false },
  { pieces: one(0x16), label: 'Not on the run’s way — map $16', run: false },
];

const hex = (v: number) => v.toString(16).padStart(2, '0');

export function placeOf(map: number): { n: number; dx: number; dy: number } | null {
  for (let i = 0; i < LEVELS.length; i++) {
    const p = LEVELS[i].pieces.find((q) => q.map === map);
    if (p) return { n: i + 1, dx: p.x, dy: p.y };
  }
  return null;
}

/** The level's picture: a map's own (render.ts), or the glued maps drawn screen by screen. */
async function pictureOf(pieces: Piece[], w: number, h: number): Promise<string> {
  if (pieces.length === 1) return `${hex(pieces[0].map)}.png`;
  const { drawMap } = await import('./render.ts');
  const looks = existsSync('out/levels/looks.json') ? JSON.parse(readFileSync('out/levels/looks.json', 'utf8')) : {};
  const drawn = pieces.map((p) => ({ ...p, d: mapData(p.map), ...drawMap(p.map) }));
  const out = new Uint32Array(w * h);
  for (let sy = 0; sy < h; sy += 240) {
    for (let sx = 0; sx < w; sx += 256) {
      const here = drawn.filter((p) => sx >= p.x && sy >= p.y && sx < p.x + p.width && sy < p.y + p.height);
      if (!here.length) continue;
      const score = (p: (typeof here)[number]) => {
        const i = ((sy - p.y) / 240) * p.d.width + (sx - p.x) / 256;
        const colours = new Set<number>();
        for (let y = 0; y < 240; y += 2) for (let x = 0; x < 256; x += 2) colours.add(p.pixels[(sy - p.y + y) * p.width + sx - p.x + x]);
        return (looks[hex(p.map)]?.[i] ? 1000 : 0) + colours.size;
      };
      const best = here.reduce((a, b) => (score(b) > score(a) ? b : a));
      for (let y = 0; y < 240; y++) {
        const from = (sy - best.y + y) * best.width + sx - best.x;
        out.set(best.pixels.subarray(from, from + 256), (sy + y) * w + sx);
      }
    }
  }
  const src = pieces.map((p) => hex(p.map)).join('-') + '.png';
  writeFileSync(`out/levels/${src}`, encodePng(out, w, h, 1));
  return src;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = [];
  for (const [i, l] of LEVELS.entries()) {
    const pieces = l.pieces.map((p) => {
      const d = mapData(p.map);
      return { ...p, w: d.width * 256, h: d.height * 240 };
    });
    const w = Math.max(...pieces.map((p) => p.x + p.w)), h = Math.max(...pieces.map((p) => p.y + p.h));
    levels.push({ n: i + 1, maps: l.pieces.map((p) => p.map), label: l.label, src: await pictureOf(l.pieces, w, h), w, h, run: l.run, pieces });
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
