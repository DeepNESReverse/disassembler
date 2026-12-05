/**
 * The maps the page shows (its levels), named as the game names them (STATUS §4, the CHR text read by
 * `$FBC2`: messages `$1B-$2E`, "YOU ARE ON A STREET." … "YOU ARE IN THE SEWERS UNDER 6TH STREET.").
 *
 *   1      Dynatron City — the ten streets and avenues joined as the game's city map lays them out
 *          (src/city.ts): each one a piece, the streets turned upright
 *   2      City Map — the game's own map screen (area 8, the menu's MAP and after a street is cleared)
 *   3-6    A Street … D Street;  7-12  1st Ave … 6th Ave  (`$80` = 16 02 1E 24 / 28 09 2C 33 38 3C)
 *   13-22  the sewers under each, in the same order (`$80` + 1)
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { areaAt } from './level.ts';
import { areaFile, draw } from './render.ts';
import { AVENUES, STREETS, drawCity } from './city.ts';

export interface Piece { id: string; label: string; src: string; x: number; y: number; w: number; h: number; area?: number; turned?: boolean }
export interface PageLevel {
  n: number;
  label: string;
  /** The area (`$80`) the level is, or null for the joined city. */
  area: number | null;
  w: number;
  h: number;
  tops: number[];
  pieces: Piece[];
  /** Where its exits lead (the game's names), for the card. */
  next: string[];
}

const hex = (n: number) => n.toString(16).padStart(2, '0');
const file = areaFile;
const dec = (n: number) => String(n).padStart(2, '0');
const roads = [...STREETS, ...AVENUES];
const nameOf = new Map<number, string>([
  ...roads.map((r) => [r.id, r.name] as [number, string]),
  ...roads.map((r) => [r.id + 1, `Sewers under ${r.name.replace(' Ave', ' Street')}`] as [number, string]),
  [8, 'City Map'],
]);

function single(n: number, id: number, label: string): PageLevel {
  const a = areaAt(id);
  return { n, label, area: id, w: a.width, h: 192, tops: [0], pieces: [{ id: `area-${dec(id)}`, label, src: file(id), x: 0, y: 0, w: a.width, h: 192, area: id }], next: [] };
}

export function levels(): PageLevel[] {
  const city = drawCity();
  const L: PageLevel[] = [
    {
      n: 1,
      label: 'Dynatron City',
      area: null,
      w: city.W,
      h: city.H,
      tops: [0],
      // Avenues first, the streets over them (city.ts).
      pieces: [...city.pieces].sort((a, b) => Number(a.turned) - Number(b.turned)).map((p) => ({
        id: `city-${dec(p.id)}`,
        label: p.name,
        src: p.turned ? `city-${dec(p.id)}.png` : file(p.id),
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        area: p.id,
        turned: p.turned,
      })),
      next: [],
    },
    single(2, 8, 'City Map'),
  ];
  for (const r of roads) L.push(single(L.length + 1, r.id, r.name));
  for (const r of roads) L.push(single(L.length + 1, r.id + 1, nameOf.get(r.id + 1)!));
  return L;
}

/** The page level of an area (`$80`), the joined city aside. */
export function levelOfArea(L: PageLevel[], area: number): PageLevel | null {
  return L.find((l) => l.area === area) ?? null;
}

export { nameOf };

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const L = levels();
  for (const l of L) for (const p of l.pieces) {
    if (p.turned) {
      // The street turned a quarter left, as city.ts lays it (its 1ST AVE end at the bottom).
      const img = draw(areaAt(p.area!));
      const px = new Uint32Array(img.w * img.h);
      for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) px[(img.w - 1 - x) * img.h + y] = img.px[y * img.w + x];
      writeFileSync(`out/levels/${p.src}`, encodePng(px, img.h, img.w, 1));
    } else if (l.area !== null) {
      const img = draw(areaAt(p.area!));
      writeFileSync(`out/levels/${p.src}`, encodePng(img.px, img.w, img.h, 1));
    }
  }
  const c = drawCity();
  writeFileSync('out/levels/city.png', encodePng(c.px, c.W, c.H, 1));
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: L }, null, 1) + '\n');
  for (const l of L) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} piece(s)`);
}
