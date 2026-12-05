/**
 * The whole city in one picture, laid out as the game's own city map (area 8) lays it out.
 *
 * The map's "YOU ARE HERE" sprite (`$A150`, STATUS §4) puts the hero at one map pixel per 8 of the
 * game's: on a street (A-D ST, area kind 2 running between the avenues) the sprite's x is the street's
 * own (`$A1A6` table: A `$20`, B `$60`, C `$A0`, D `$E0`) and y = `$B8` − hero x / 8; on an avenue y is
 * the avenue's own (1ST `$B8`, 2ND `$98`, 3RD `$78`, 4TH `$58`, 5TH `$38`, 6TH `$18`) and
 * x = hero x / 8 + `$20` (5TH AVE + `$60`). Multiplied by 8 this is the game's geometry in its own
 * pixels: street j is the vertical line X = 8·x_j, its pixel s at Y = 8·`$B8` − s; avenue k is the
 * horizontal line Y = 8·y_k, its pixel t at X = 8·`$20` + t (5TH: 8·`$60` + t). Nothing is fitted.
 *
 * Each area's picture (render.ts, 192 px high) is laid along its line with the hero's walking line
 * (`WALK`, the sidewalk the hero's feet stand on) on it: an avenue as it is; a street turned a quarter
 * left (its start, the 1ST AVE corner, at the bottom; its sky to the west), as the map draws streets
 * upright. Where they cross, the streets are drawn over the avenues (an avenue loses 192 px of each
 * 512-px block, a street would lose 192 of each 256 the other way round).
 * The sewers under them are laid out the same way (the map's marker uses the same formula there).
 *   node --experimental-strip-types --no-warnings src/city.ts   → out/levels/city.png, sewers.png (+ .json)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { areaAt } from './level.ts';
import { draw } from './render.ts';

/** The field's row (px) the hero walks on: his feet on the sidewalk (runs/stills, frames 1000-35000). */
export const WALK = 176;
/** The map's "you are here" origin and scale (`$A150`). */
const SCALE = 8;
const BOTTOM = 0xb8 * SCALE;

export const STREETS = [
  { id: 0x16, name: 'A Street', short: 'A ST', mapX: 0x20 },
  { id: 0x02, name: 'B Street', short: 'B ST', mapX: 0x60 },
  { id: 0x1e, name: 'C Street', short: 'C ST', mapX: 0xa0 },
  { id: 0x24, name: 'D Street', short: 'D ST', mapX: 0xe0 },
];
export const AVENUES = [
  { id: 0x28, name: '1st Ave', short: '1ST', mapY: 0xb8, mapX0: 0x20 },
  { id: 0x09, name: '2nd Ave', short: '2ND', mapY: 0x98, mapX0: 0x20 },
  { id: 0x2c, name: '3rd Ave', short: '3RD', mapY: 0x78, mapX0: 0x20 },
  { id: 0x33, name: '4th Ave', short: '4TH', mapY: 0x58, mapX0: 0x20 },
  { id: 0x38, name: '5th Ave', short: '5TH', mapY: 0x38, mapX0: 0x60 },
  { id: 0x3c, name: '6th Ave', short: '6TH', mapY: 0x18, mapX0: 0x20 },
];

/** Where each area's picture lies on the city (its top-left, size, and whether it is turned). */
export interface CityPiece { id: number; name: string; x: number; y: number; w: number; h: number; turned: boolean }

/** `under` 1: the sewers under each (area + 1, the same marker formula: `$A150`, STATUS §4). */
export function layout(pad = 32, under = 0) {
  const pieces: CityPiece[] = [];
  for (const s of STREETS) {
    const { w } = draw(areaAt(s.id + under));
    // Turned a quarter left: the picture's x runs up (Y = BOTTOM − s), its y runs east.
    pieces.push({ id: s.id + under, name: under ? `Sewers under ${s.name}` : s.name, x: s.mapX * SCALE - WALK, y: BOTTOM - w, w: 192, h: w, turned: true });
  }
  for (const a of AVENUES) {
    const { w } = draw(areaAt(a.id + under));
    pieces.push({ id: a.id + under, name: under ? `Sewers under ${a.name.replace(' Ave', ' Street')}` : a.name, x: a.mapX0 * SCALE, y: a.mapY * SCALE - WALK, w, h: 192, turned: false });
  }
  const x0 = Math.min(...pieces.map((p) => p.x)) - pad;
  const y0 = Math.min(...pieces.map((p) => p.y)) - pad;
  for (const p of pieces) { p.x -= x0; p.y -= y0; }
  const W = Math.max(...pieces.map((p) => p.x + p.w)) + pad;
  const H = Math.max(...pieces.map((p) => p.y + p.h)) + pad;
  return { pieces, W, H, origin: [x0, y0] as [number, number] };
}

export function drawCity(back = 0x101010, streetsOver = true, under = 0) {
  const { pieces, W, H, origin } = layout(32, under);
  const px = new Uint32Array(W * H).fill(back);
  for (const p of [...pieces].sort((a, b) => (Number(a.turned) - Number(b.turned)) * (streetsOver ? 1 : -1))) {
    const img = draw(areaAt(p.id));
    for (let y = 0; y < img.h; y++)
      for (let x = 0; x < img.w; x++) {
        const c = img.px[y * img.w + x];
        // Turned a quarter left: (x, y) → (y, w − 1 − x).
        const [cx, cy] = p.turned ? [p.x + y, p.y + img.w - 1 - x] : [p.x + x, p.y + y];
        px[cy * W + cx] = c;
      }
  }
  return { W, H, px, pieces, origin };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const [under, name] of [[0, 'city'], [1, 'sewers']] as const) {
    const { W, H, px, pieces, origin } = drawCity(0x101010, true, under);
    writeFileSync(`out/levels/${name}.png`, encodePng(px, W, H, 1));
    writeFileSync(`out/levels/${name}.json`, JSON.stringify({ w: W, h: H, origin, scale: SCALE, walk: WALK, pieces }, null, 1));
    console.log(`${name} ${W}×${H}, ${pieces.length} pieces`);
  }
}
