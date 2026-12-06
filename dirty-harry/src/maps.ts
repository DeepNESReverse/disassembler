/**
 * The maps page's levels → out/levels/maps.json + one PNG per piece, from the cartridge (level.ts,
 * render.ts) and the places' catalogue (rooms.ts: columns, map rows, CHR, palette per place).
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts
 *
 * The game names its levels by number only ("the password for level 2 is misty", PRG $3D963), so
 * the page's maps are "Level 1" … "Level 3", one each; level 1's three worlds ($CA 0 the street,
 * 1 + 3 the offices and corridors, 2 the sewer) are stacked on its one map. Each piece is a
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
import { layout, stretches } from './sewer.ts';
import { pieces as corridorSpans } from './corridors.ts';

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
  // The street's, offices' and corridors' x are their map columns; the sewer's start at 0.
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

// Level 1 is one map, as the game numbers it: the street (stretch A, bank 0; stretch B and its ten
// rooms, bank 1) on top; under it the 62 offices (CA 1, the shared map's top strips) over the
// corridors (CA 3, its bottom strips, one piece a floor), column for column; under them the sewer (CA 2, lit, `$06DA`
// set), its stretches laid out in two dimensions by its own pipe table (sewer.ts), rows 216 px apart.
const street = of((p) => p.level === 1 && (p.group === 'street' || p.group === 'street rooms'));
const streetPieces = street.map((p, i) =>
  piece(p, `level-1-street-${String(i).padStart(2, '0')}`, p.group === 'street' ? `Street, stretch ${p.name.slice(-1)}` : `Street room ${i - 1}`),
);
const GAP = 64;
const yOffices = Math.max(...streetPieces.map((p) => p.y + p.h)) + GAP;
const offices = of((p) => p.level === 1 && p.group === 'offices').sort((a, b) => a.drawn[0] - b.drawn[0]);
const corridors = of((p) => p.group === 'corridors')[0];
const officePieces = offices.map((p, i) => piece(p, `level-1-office-${String(i).padStart(2, '0')}`, `Office ${i + 1}`, yOffices));
const officeH = Math.max(...officePieces.map((p) => p.h));
// The corridors cut into floors (corridors.ts: a floor and half of each wall run beside it), each at its
// own columns, so the row looks as the one picture did.
const corridorPieces = corridorSpans.map((sp) =>
  piece({ ...corridors, drawn: [sp.c0, sp.c1] }, `level-1-corridor-${String(sp.n).padStart(2, '0')}`, sp.floor ? `Corridor ${sp.n + 1}` : 'Corridors, past the last floor', yOffices + officeH + 16),
);
const ySewer = corridorPieces[0].y + corridorPieces[0].h + GAP;
const sewer = of((p) => p.group === 'sewer')[0];
const { placed } = layout();
const sewerPieces = stretches.map((st) => {
  const pc = piece({ ...sewer, drawn: [st.c0, st.c1] }, `level-1-sewer-${String(st.n).padStart(2, '0')}`, `Sewer ${st.n + 1}`);
  const at = placed.get(st.n)!;
  return { ...pc, x: at.ox + st.c0 * 16, y: ySewer + at.row * 216 };
});
level('Level 1', [...streetPieces, ...officePieces, ...corridorPieces, ...sewerPieces]);

// Level 2: one street.
level('Level 2', [piece(of((p) => p.level === 2)[0], 'level-2', 'Level 2')]);

// Level 3: the seven sections at their columns of the one map, in the order `$07E2` counts them.
level(
  'Level 3',
  of((p) => p.level === 3).map((p) => piece(p, `level-3-${p.name.replace(' ', '-')}`, `Section ${Number(p.name.slice(-1)) + 1}`)),
);

writeFileSync(resolve(OUT, 'maps.json'), JSON.stringify({ levels }, null, 1) + '\n');
for (const l of levels) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} pieces`);
