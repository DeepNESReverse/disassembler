/**
 * The maps the page shows (its levels), named as the game names them (STATUS §4, the CHR text read by
 * `$FBC2`: messages `$1B-$2E`, "YOU ARE ON A STREET." … "YOU ARE IN THE SEWERS UNDER 6TH STREET.").
 *
 *   1      Dynatron City — the ten streets and avenues joined as the game's city map lays them out
 *          (src/city.ts): each one a piece, the streets turned upright
 *   2      The Sewers — the ten sewers joined the same way ("YOU ARE IN THE SEWERS")
 *   3      City Map — the game's own map screen (area 8, the menu's MAP and after a street is cleared)
 *   4-7    A Street … D Street;  8-13  1st Ave … 6th Ave  (`$80` = 16 02 1E 24 / 28 09 2C 33 38 3C)
 *   14-23  the sewers under each, in the same order (`$80` + 1)
 *   24-    the interiors (INTERIORS), by the street their door is on
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { areaAt } from './level.ts';
import { areaFile, draw } from './render.ts';
import { AVENUES, STREETS, drawCity } from './city.ts';
import { exits } from './experiments/area-exits.ts';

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

/**
 * The interiors (area kind 0, and the factory's kind-1 floors 10-13), named by the sign over their
 * door on the street pictures (out/levels/area-NN.png at the door columns of the exit lists, STATUS §4);
 * two have no sign. The Mega Mall's two inner floors and the Proto Cola factory's four (the city map's
 * PROTO COLA block, marker C0,98; "ENTER FACTORY THROUGH SKULL") are numbered by area, as the game
 * names neither.
 */
export const INTERIORS: [number, string][] = [
  [0x0f, 'Mega Mall'], [0x14, 'Mega Mall 2'], [0x15, 'Mega Mall 3'],
  [0x10, 'Proto Cola Factory 1'], [0x11, 'Proto Cola Factory 2'], [0x12, 'Proto Cola Factory 3'], [0x13, 'Proto Cola Factory 4'],
  [0x18, 'Gas Station (A Street)'], [0x20, 'A Street building'], [0x19, 'TV Station'], [0x1a, "Armand's Restaurant"],
  [0x1b, 'Theater'], [0x1c, 'Night Club'], [0x1d, 'Motel'],
  [0x04, 'Barber'], [0x05, 'City'], [0x06, 'Hospital'],
  [0x21, 'Police'], [0x22, 'DDC HQ'], [0x23, 'High School'],
  [0x32, 'Drugs'], [0x26, "Matt's Meats"], [0x37, 'Hardware Express'], [0x27, 'Sewer Plant'],
  [0x3f, 'Phone Co'], [0x2a, 'Toy Store'], [0x45, 'Florist'], [0x2b, 'Book Store'],
  [0x0b, 'Comics'], [0x0c, 'Sporting Goods'], [0x0d, 'Public Library'], [0x0e, 'Donuts'],
  [0x2e, 'Get It & Get Out (3rd Ave)'], [0x2f, 'Supermarket'], [0x30, 'Health Club'], [0x31, 'Beauty Parlor'],
  [0x35, 'Fire Station'], [0x36, 'Bank'], [0x3a, "Harry's Diner"], [0x3b, 'News Stand'],
  [0x3e, 'Auto Repair'], [0x40, 'Bus Station'], [0x41, 'Gas Station (6th Ave)'], [0x42, "Ed's Fruit"], [0x43, 'Get It & Get Out (6th Ave)'],
];
for (const [id, name] of INTERIORS) nameOf.set(id, name);

/** Where an area's exits lead, by the game's names, once each. */
const nextOf = (id: number) => [...new Set(exits(id).map((e) => nameOf.get(e.target & 0x7f)).filter((x): x is string => !!x))];

function whole(n: number, label: string, under: number): PageLevel {
  const c = drawCity(0x101010, true, under);
  const name = under ? 'sewers' : 'city';
  return {
    n,
    label,
    area: null,
    w: c.W,
    h: c.H,
    tops: [0],
    // Avenues first, the streets over them (city.ts).
    pieces: [...c.pieces].sort((a, b) => Number(a.turned) - Number(b.turned)).map((p) => ({
      id: `${name}-${dec(p.id)}`,
      label: p.name,
      src: p.turned ? `turned-${dec(p.id)}.png` : file(p.id),
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      area: p.id,
      turned: p.turned,
    })),
    next: [],
  };
}

export function levels(): PageLevel[] {
  const L: PageLevel[] = [whole(1, 'Dynatron City', 0), whole(2, 'The Sewers', 1), single(3, 8, 'City Map')];
  for (const r of roads) L.push(single(L.length + 1, r.id, r.name));
  for (const r of roads) L.push(single(L.length + 1, r.id + 1, nameOf.get(r.id + 1)!));
  for (const [id, name] of INTERIORS) L.push(single(L.length + 1, id, name));
  for (const l of L) if (l.area !== null) l.next = nextOf(l.area);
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
  for (const [under, name] of [[0, 'city'], [1, 'sewers']] as const) {
    const c = drawCity(0x101010, true, under);
    writeFileSync(`out/levels/${name}.png`, encodePng(c.px, c.W, c.H, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: L }, null, 1) + '\n');
  for (const l of L) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} piece(s)`);
}
