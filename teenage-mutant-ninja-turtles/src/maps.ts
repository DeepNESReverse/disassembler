/**
 * The maps the page shows (its levels), in the game's order (STATUS §6): each area's overhead map
 * with its interiors laid under it, the dam (area 2's interior 1) on its own, and area 6, the
 * Technodrome, which has no overhead map. Each map is a piece of its level (out/levels/<id>.png,
 * src/render.ts); the passages between them (level.ts `passages`, STATUS §7) are the level's
 * links: where the hero goes in, and where he comes out, both in the level's pixels.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { CODE_DRAWN, interior, interiorCount, overhead, passages, screenH, type MapDef } from './level.ts';

/** The areas as the information screen numbers them (`$48` + 1); area 6 is the Technodrome's inside. */
export const AREA_NAMES = ['Area 1', 'Area 2', 'Area 3', 'Area 4', 'Area 5', 'Area 6 — the Technodrome'];

export interface Piece {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Link {
  /** The passage's place and where it leads, in the page level's pixels. */
  from: { piece: string; x: number; y: number };
  to: { piece: string; x: number; y: number };
  /** The record's PRG offset (STATUS §7). */
  at: number;
  /** 'in': from the overhead map (or deeper in, area 6's rooms) into an interior; 'out': back. */
  way: 'in' | 'out';
}
export interface PageLevel {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
  links: Link[];
}

const GAP = 64;

/** The maps of a page level: [area, inside, index] for each. */
const PAGES: { label: string; maps: MapDef[] }[] = [];
for (let a = 0; a < 6; a++) {
  const inside = Array.from({ length: interiorCount(a) }, (_, i) => interior(a, i));
  if (a === 1) {
    PAGES.push({ label: AREA_NAMES[1], maps: [overhead(1), inside[0]] });
    PAGES.push({ label: 'Area 2 — the dam, under water', maps: [inside[1]] });
  } else PAGES.push({ label: AREA_NAMES[a], maps: a < 5 ? [overhead(a), ...inside] : inside });
}

const mapLabel = (m: MapDef) =>
  m.inside ? (m.id === CODE_DRAWN ? `area ${m.area + 1}, room ${m.index}: the Technodrome (a frame of the run)` : `area ${m.area + 1}, interior ${m.index}`) : `area ${m.area + 1}, the overhead map`;

/** A level's pieces: the overhead map at the top, the interiors under it on shelves. */
function lay(maps: MapDef[]): { w: number; h: number; pieces: Piece[] } {
  const size = (m: MapDef) => ({ w: m.w * 256, h: m.h * screenH(m) });
  const top = maps[0].inside ? null : maps[0];
  const rest = top ? maps.slice(1) : maps;
  const limit = Math.max(top ? size(top).w : 0, ...rest.map((m) => size(m).w), 1536);
  const pieces: Piece[] = [];
  let y = 0;
  if (top) {
    pieces.push({ id: top.id, label: mapLabel(top), src: `${top.id}.png`, x: 0, y: 0, ...size(top) });
    y = size(top).h + GAP;
  }
  let x = 0;
  let shelf = 0;
  for (const m of rest) {
    const s = size(m);
    if (x > 0 && x + s.w > limit) {
      y += shelf + GAP;
      x = 0;
      shelf = 0;
    }
    pieces.push({ id: m.id, label: mapLabel(m), src: `${m.id}.png`, x, y, ...s });
    x += s.w + GAP;
    shelf = Math.max(shelf, s.h);
  }
  const w = Math.max(...pieces.map((p) => p.x + p.w));
  const h = Math.max(...pieces.map((p) => p.y + p.h));
  return { w, h, pieces };
}

/**
 * Area 5's room 6, the Technodrome (CODE_DRAWN): no record leads to it — `$E747` turns a record out of
 * the sewer whose number is `$55` into it (STATUS §7). The run's `$55` is 2 (frame 48 728: interior 2 to
 * 6), so interior 2's record into room 5 leads, in the run, to room 6 as well — at the same place.
 */
const TECHNODROME_SEWER = 'in-5-2';

export const LEVELS: PageLevel[] = PAGES.map((p, i) => {
  const { w, h, pieces } = lay(p.maps);
  const at = new Map(pieces.map((q) => [q.id, q]));
  const links: Link[] = [];
  for (const m of p.maps) {
    for (const ps of passages(m)) {
      const a = at.get(m.id)!;
      const b = at.get(ps.to);
      if (!b) continue;
      const cx = (ps.cell % m.w) * 256;
      const cy = Math.floor(ps.cell / m.w) * screenH(m);
      links.push({
        from: { piece: m.id, x: a.x + cx + ps.x, y: a.y + cy + ps.y },
        // The hero's place where he comes out: the camera + his place on the screen (x `$0480`,
        // y `$0460`, the field's line 4 being the camera's y).
        to: { piece: ps.to, x: b.x + ps.camX + ps.heroX, y: b.y + ps.camY + ps.heroY - 4 },
        at: ps.at,
        way: !m.inside || (ps.inside === 1 && ps.index > m.index) ? 'in' : 'out',
      });
      const t = at.get(CODE_DRAWN);
      if (m.id === TECHNODROME_SEWER && ps.inside === 1 && ps.index > m.index && t)
        links.push({
          from: { piece: m.id, x: a.x + cx + ps.x, y: a.y + cy + ps.y },
          to: { piece: CODE_DRAWN, x: t.x + ps.camX + ps.heroX, y: t.y + ps.camY + ps.heroY - 4 },
          at: ps.at,
          way: 'in',
        });
    }
  }
  return { n: i + 1, label: p.label, w, h, pieces, links };
});

/** The page level and the piece a map is on. */
export function placeOf(id: string): { n: number; piece: Piece } | null {
  for (const l of LEVELS) for (const piece of l.pieces) if (piece.id === id) return { n: l.n, piece };
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} maps, ${l.links.length} passages`);
}
