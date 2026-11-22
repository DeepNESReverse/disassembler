/**
 * The maps the page shows (its levels), in the game's order (STATUS §6): one page level per stage,
 * the stages as the game counts them (`$9B5D`: areas below `$0A`, `$0E`, `$11`, `$18` and the rest),
 * then the bonus stages (`$2A`-`$2E`, STATUS §7). A piece is one layout drawn whole
 * (out/levels/<id>.png, src/render.ts): an area or one of its sections, laid left to right in the
 * game's order, a new row past LIMIT px. Areas that only reuse an earlier layout (the restart areas
 * `$23`-`$28`) are not drawn twice.
 *
 * What a player never sees (`unseen`): the pieces the run never shows (from out/levels/seen.json,
 * written by take-pack.ts: the camera's field over the run, in 32-px blocks), whole pieces the run
 * never enters, and the bonus stages, reached only by a bell (STATUS §7).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { type Header, type Piece as LevelPiece } from './level.ts';
import { distinctPieces } from './render.ts';

export interface Piece {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  c5: number;
  section: number;
  vertical: boolean;
  /** What a player never sees there (STATUS §7), in the piece's pixels. */
  unseen: { x: number; y: number; w: number; h: number; why: string }[];
}
export interface PageLevel {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
  links: never[];
}

const GAP = 48;
const LIMIT = 5200;
const h2 = (n: number) => n.toString(16).padStart(2, '0');

/** The stage an area is in (`$9B5D`), 1-5; 6 the bonus stages; 0 the screens between (not drawn). */
export function stageOf(c5: number): number {
  if (c5 >= 0x2a && c5 <= 0x2e) return 6;
  if (c5 > 0x21) return 0;
  return c5 < 0x0a ? 1 : c5 < 0x0e ? 2 : c5 < 0x11 ? 3 : c5 < 0x18 ? 4 : 5;
}
const STAGE_NAMES = ['', 'Stage 1', 'Stage 2', 'Stage 3', 'Stage 4', 'Stage 5', 'Bonus stages'];

export const size = (h: Header) => ({ w: h.vertical ? 256 : 256 * (h.lastPage + 1), h: h.vertical ? 256 * (h.lastPage + 1) : 32 * h.rows });

/** The 32-px blocks the run's camera showed, per piece (take-pack.ts). */
const SEEN: Record<string, string[]> = existsSync('out/levels/seen.json') ? JSON.parse(readFileSync('out/levels/seen.json', 'utf8')) : {};

function unseenOf(p: LevelPiece, w: number, h: number): Piece['unseen'] {
  const stage = stageOf(p.c5);
  if (stage === 6) return [{ x: 0, y: 0, w, h, why: `bonus stage $${h2(p.c5)}: entered only from a bell (an item of kind 5-7, $DDBA); the TAS takes none` }];
  const rows = SEEN[p.id];
  if (!rows) return [{ x: 0, y: 0, w, h, why: `area $${h2(p.c5)}${p.section ? ` section ${p.section}` : ''}: the TAS never enters it` }];
  const out: Piece['unseen'] = [];
  rows.forEach((row, by) => {
    let start = -1;
    for (let bx = 0; bx <= row.length; bx++) {
      const hidden = bx < row.length && row[bx] === '.';
      if (hidden && start < 0) start = bx;
      if (!hidden && start >= 0) {
        out.push({ x: start * 32, y: by * 32, w: (bx - start) * 32, h: 32, why: 'never in the camera’s field during the TAS' });
        start = -1;
      }
    }
  });
  return out;
}

export const LEVELS: PageLevel[] = [];
{
  const byStage = new Map<number, LevelPiece[]>();
  for (const { piece, sameAs } of distinctPieces()) {
    if (sameAs) continue;
    const s = stageOf(piece.c5);
    if (!s) continue;
    if (!byStage.has(s)) byStage.set(s, []);
    byStage.get(s)!.push(piece);
  }
  for (const [stage, list] of [...byStage].sort((a, b) => a[0] - b[0])) {
    const pieces: Piece[] = [];
    let x = 0;
    let y = 0;
    let shelf = 0;
    for (const p of list) {
      const { w, h } = size(p.h);
      if (x > 0 && x + w > LIMIT) {
        y += shelf + GAP;
        x = 0;
        shelf = 0;
      }
      const label = `${STAGE_NAMES[stage]} — area $${h2(p.c5)}${p.section ? ` part ${p.section + 1}` : ''}`;
      pieces.push({ id: p.id, label, src: `${p.id}.png`, x, y, w, h, c5: p.c5, section: p.section, vertical: p.h.vertical, unseen: unseenOf(p, w, h) });
      x += w + GAP;
      shelf = Math.max(shelf, h);
    }
    const w = Math.max(...pieces.map((q) => q.x + q.w));
    LEVELS.push({ n: LEVELS.length + 1, label: STAGE_NAMES[stage], w, h: y + shelf, pieces, links: [] });
  }
}

/** The page level and the piece with that id. */
export function placeOf(id: string): { n: number; piece: Piece } | null {
  for (const l of LEVELS) for (const piece of l.pieces) if (piece.id === id) return { n: l.n, piece };
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} maps (${l.pieces.map((p) => p.id).join(', ')}), ${l.pieces.reduce((n, p) => n + p.unseen.length, 0)} unseen boxes`);
}
