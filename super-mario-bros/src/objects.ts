/**
 * The objects layer of the maps (STATUS §14): every object an area's enemy data puts, drawn where
 * the game puts it with its picture (objects-table.ts), one transparent picture a piece of a world
 * map (out/levels/objects/<piece id>.png, the piece's size and place) and a list (objects.json).
 *   node --experimental-strip-types --no-warnings src/objects.ts
 *
 * An entry (enemies.ts) of kind k stands at its x and row × 16; the slot is born that far off it as
 * the run shows for k (kinds.json `place`: +8 down for most, +4 +4 for the fire bars), 0, +8 where the
 * run never shows it; the picture's top-left lies `pic` off the slot. A group entry (`$37-$3E`,
 * `$C71B`) is 2 (even) or 3 (odd) of a kind — goombas for `$37-$3A`, green koopas for `$3B-$3E` —
 * 24 px apart at y 176, or 112 for `$39 $3A $3D $3E`, from the screen's right edge when the entry
 * is read, 48 px before it (1-1: the entry at 864, the goombas at 816 and 839). Entries for the second
 * quest only (byte 1 bit 6, `$06CC`) are left out: the maps are the first quest's.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { enemies } from './enemies.ts';
import type { LevelMap, Piece } from './maps.ts';

interface KindRow {
  kind: number;
  name: string;
  img: string | null;
  w: number;
  h: number;
  pic: [number, number] | null;
  place: [number, number] | null;
}
const rows = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).objects as (KindRow & { id: string })[];
/** A kind's row; `$35`, the one saved at a castle's end, is Toad but in world 8 the princess. */
const kindRow = (kind: number, world = 0) =>
  kind === 0x35 ? rows.find((r) => r.id.endsWith(world === 7 ? 't35p' : 't35')) : rows.find((r) => r.kind === kind);
const kinds = new Map<number, KindRow>(rows.filter((r) => r.kind >= 0).map((k) => [k.kind, kindRow(k.kind)!]));
const maps: LevelMap[] = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels;

/** The objects an area's enemy data puts, first quest: [kind, x, y of the slot]. */
export function placed(area: number): { kind: number; x: number; y: number; at: number }[] {
  const out: { kind: number; x: number; y: number; at: number }[] = [];
  for (const e of enemies(area)) {
    if (e.kind !== 'enemy' || e.hard) continue;
    if (e.type >= 0x37 && e.type <= 0x3e) {
      const n = e.type - 0x37;
      const kind = n < 4 ? 0x06 : 0x00;
      const y = n & 2 ? 0x70 : 0xb0;
      for (let i = 0; i < 2 + (n & 1); i++) out.push({ kind, x: e.x - 48 + 24 * i, y, at: e.at });
      continue;
    }
    const k = kinds.get(e.type);
    const place = k?.place && Math.abs(k.place[1]) <= 32 ? k.place : [0, 8];
    out.push({ kind: e.type, x: e.x + place[0], y: e.y + place[1], at: e.at });
  }
  return out;
}

const pictures = new Map<string, { w: number; h: number; pixels: Uint32Array }>();
/** A kind's picture, from the raw pixels objects-table.ts writes beside its PNG. */
function picture(k: KindRow) {
  const img = k.img!;
  if (!pictures.has(img)) {
    const raw = readFileSync(`out/levels/${img.replace(/\.png$/, '.rgba')}`);
    const pixels = new Uint32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    pictures.set(img, { w: k.w, h: k.h, pixels });
  }
  return pictures.get(img)!;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels/objects', { recursive: true });
  const list: Record<string, { kind: number; x: number; y: number }[]> = {};
  let total = 0;
  const unseen = new Set<number>();
  for (const map of maps) {
    for (const piece of map.pieces as Piece[]) {
      const objs = placed(piece.area).filter((o) => o.x >= piece.from && o.x < piece.from + piece.w);
      const px = new Uint32Array(piece.w * piece.h).fill(TRANSPARENT);
      for (const o of objs) {
        const k = kindRow(o.kind, map.world);
        if (!k?.img || !k.pic) {
          unseen.add(o.kind);
          continue;
        }
        const p = picture(k);
        const x0 = o.x - piece.from + k.pic[0];
        const y0 = o.y + k.pic[1];
        for (let y = 0; y < p.h; y++) {
          for (let x = 0; x < p.w; x++) {
            const v = p.pixels[y * p.w + x];
            const X = x0 + x;
            const Y = y0 + y;
            if (v === TRANSPARENT || X < 0 || Y < 0 || X >= piece.w || Y >= piece.h) continue;
            px[Y * piece.w + X] = v;
          }
        }
      }
      list[piece.id] = objs.map((o) => ({ kind: o.kind, x: o.x - piece.from, y: o.y }));
      total += objs.length;
      writeFileSync(`out/levels/objects/${piece.id}.png`, encodePng(px, piece.w, piece.h, 1));
    }
  }
  writeFileSync('out/levels/objects.json', JSON.stringify(list));
  console.log(`${total} objects on ${Object.keys(list).length} pieces; kinds with no picture: ${[...unseen].map((k) => `$${k.toString(16)}`).join(' ') || 'none'}`);
}
