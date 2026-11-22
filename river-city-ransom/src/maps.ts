/**
 * The world map the page shows: every area of River City drawn whole from the cartridge (render.ts,
 * the field's rows 4-23) and laid out by the transitions (STATUS §6):
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/1.png, maps.json
 *
 * The exits (`$A748 + 2 × area`, world.ts) join the areas into one line, 0 → `$22`, each area's way on
 * into the next; two dead ends hang off it (Sherman Park, 4, through a gap in area 3's fence; area 8,
 * the bridge's stairs, from area 7). The line is broken into rows by the place names the status bar
 * types (`$9CBB + area` → the bank 3 strings, world.ts): each row a stretch of the walk, the next row
 * going on where it ends. A dead end lies under the door it is entered by.
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { field } from './level.ts';
import { drawField } from './render.ts';
import { exitsOf, placeName } from './world.ts';

/** The rows, in the game's order (the areas' place names, STATUS §6). */
export const ROWS: number[][] = [
  [0x00, 0x01, 0x02, 0x03, 0x05, 0x06], // Cross Town High, Sticksville, Grotto Mall, Waterfront Mall
  [0x07, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f], // Capitol Ave. Bridge, Downtown, W.S.L. Co. Warehouse, Armstrong Thru-way
  [0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17], // Downtown, Flatirons Mall, Vacant 3rd Wheel Factory
  [0x18, 0x19, 0x1a, 0x1b, 0x1c], // Oak Hill Mall, Burb Village, River City High's yard
  [0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22], // inside River City High: the gym, the halls, the roof
];
/** Dead ends, under the door they are entered by: [area, parent]. */
export const BELOW: [number, number][] = [
  [0x04, 0x03],
  [0x08, 0x07],
];

export const GAP = 8;
export const ROW_GAP = 24;
export const FIELD_H = 160;

export interface Piece {
  area: number;
  name: string;
  x: number;
  y: number;
  sx: number;
  sy: number;
  w: number;
  h: number;
}

export function pieces(): Piece[] {
  const out: Piece[] = [];
  let y = 0;
  for (const row of ROWS) {
    let x = 0;
    let deep = 0;
    for (const area of row) {
      const f = field(area);
      out.push({ area, name: placeName(area), x, y, sx: 0, sy: 0, w: f.width, h: FIELD_H });
      for (const [a, parent] of BELOW) {
        if (parent !== area) continue;
        // Under the door's left edge (exitsOf: the exit's x range on the parent).
        const door = exitsOf(parent).find((e) => e.toArea === a)!;
        const g = field(a);
        out.push({ area: a, name: placeName(a), x: x + Math.max(0, door.x0 - 64), y: y + FIELD_H + GAP, sx: 0, sy: 0, w: g.width, h: FIELD_H });
        deep = FIELD_H + GAP;
      }
      x += f.width + GAP;
    }
    y += FIELD_H + deep + ROW_GAP;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = pieces();
  const w = Math.max(...list.map((p) => p.x + p.w));
  const h = Math.max(...list.map((p) => p.y + p.h));
  const pixels = new Uint32Array(w * h);
  for (const p of list) {
    const pic = drawField(field(p.area));
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) pixels[(p.y + y) * w + p.x + x] = pic.pixels[y * pic.width + x];
  }
  writeFileSync('out/levels/1.png', encodePng(pixels, w, h, 1));
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: [{ n: 1, label: 'River City', src: '1.png', w, h, pieces: list }] }, null, 1) + '\n');
  console.log(`River City: ${w} × ${h}, ${list.length} areas`);
}
