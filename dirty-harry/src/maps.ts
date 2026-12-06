/**
 * The maps page's levels → out/levels/maps.json + one PNG per piece, from the cartridge (level.ts,
 * render.ts) and the places' catalogue (rooms.ts: columns, map rows, CHR, palette per place).
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts
 *
 * The game names its levels by number only ("the password for level 2 is misty", PRG $3D963), so
 * the page's maps are "Level 1" … "Level 3"; level 1, a street over a block of offices and
 * corridors and a sewer under it, is three maps, one per world ($CA 0, 1 + 3, 2). Each piece is a
 * place the camera can be in (rooms.ts), laid at its own columns of its map — places that follow
 * each other in a map follow each other on the page (the street's two stretches and its rooms;
 * level 3's sections), the offices (top strips) over the corridors (bottom strips) of the map they
 * share, column for column.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/kit/libs/nes/src/png.ts';
import { tilesOf, draw } from './render.ts';
import { catalogue, type PlaceDef } from './rooms.ts';

const OUT = resolve(import.meta.dirname, '../out/levels');
mkdirSync(OUT, { recursive: true });

interface Piece { id: string; label: string; src: string; x: number; y: number; w: number; h: number }
const places = catalogue();
const of = (f: (p: PlaceDef) => boolean) => places.filter(f);

/** A place drawn: its columns [first, end) clipped to its map, its map rows, its look. */
function piece(p: PlaceDef, id: string, label: string, y0 = 0): Piece {
  const c0 = Math.max(0, p.drawn[0]), c1 = Math.min(p.mapColumns, p.drawn[1]);
  const t = tilesOf(p.map, p.strips, c0, c1);
  const [r0, r1] = p.rows.map;
  const rows = { w: t.w, h: r1 - r0, tiles: t.tiles.subarray(r0 * t.w, r1 * t.w), pals: t.pals.subarray(r0 * t.w, r1 * t.w) };
  const { W, H, px } = draw(rows, { chr: p.chr.slice(-4), palette: p.palette });
  const src = `${id}.png`;
  writeFileSync(resolve(OUT, src), encodePng(px, W, H, 1));
  return { id, label, src, x: c0 * 16, y: y0, w: W, h: H };
}

const levels: { n: number; label: string; w: number; h: number; pieces: Piece[] }[] = [];
const level = (label: string, pieces: Piece[]) => {
  const x0 = Math.min(...pieces.map((p) => p.x));
  for (const p of pieces) p.x -= x0;
  levels.push({
    n: levels.length + 1,
    label,
    w: Math.max(...pieces.map((p) => p.x + p.w)),
    h: Math.max(...pieces.map((p) => p.y + p.h)),
    pieces,
  });
};

// Level 1, the street: stretch A (bank 0), stretch B and its ten rooms (bank 1) — one map.
const street = of((p) => p.level === 1 && (p.group === 'street' || p.group === 'street rooms'));
level(
  'Level 1',
  street.map((p, i) => piece(p, `level-1-street-${String(i).padStart(2, '0')}`, p.group === 'street' ? `Street, stretch ${p.name.slice(-1)}` : `Street room ${i - 1}`)),
);

// Level 1, inside: the 62 offices (CA 1, the map's top strips) over the corridors (CA 3, its bottom
// strips), column for column, 16 px apart.
const offices = of((p) => p.level === 1 && p.group === 'offices').sort((a, b) => a.drawn[0] - b.drawn[0]);
const corridors = of((p) => p.group === 'corridors')[0];
const officePieces = offices.map((p, i) => piece(p, `level-1-office-${String(i).padStart(2, '0')}`, `Office ${i + 1}`));
const officeH = Math.max(...officePieces.map((p) => p.h));
level('Level 1 offices and corridors', [...officePieces, piece(corridors, 'level-1-corridors', 'Corridors', officeH + 16)]);

// Level 1, the sewer (CA 2), lit (`$06DA` set).
level('Level 1 sewer', [piece(of((p) => p.group === 'sewer')[0], 'level-1-sewer', 'Sewer')]);

// Level 2: one street.
level('Level 2', [piece(of((p) => p.level === 2)[0], 'level-2', 'Level 2')]);

// Level 3: the seven sections at their columns of the one map, in the order `$07E2` counts them.
level(
  'Level 3',
  of((p) => p.level === 3).map((p) => piece(p, `level-3-${p.name.replace(' ', '-')}`, `Section ${Number(p.name.slice(-1)) + 1}`)),
);

writeFileSync(resolve(OUT, 'maps.json'), JSON.stringify({ levels }, null, 1) + '\n');
for (const l of levels) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} pieces`);
