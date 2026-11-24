/**
 * The maps the page shows (its levels), in the game's order (STATUS §6): one page level per stage,
 * the stages as the game counts them (`$9B5D`: areas below `$0A`, `$0E`, `$11`, `$18` and the rest),
 * then the bonus stages (`$2A`-`$2E`, STATUS §7). A piece is one layout drawn whole
 * (out/levels/<id>.png, src/render.ts): an area or one of its sections.
 *
 * **A stage's pieces are glued as the run goes through them** (out/levels/visits.json,
 * src/experiments/visits.ts): the first at the origin. A section switch keeps the screen (the camera's
 * last screen in one section shows Jackie where the next section's first shows him), so the next
 * section lies with its first camera place on the last one of the section before. The next area (after
 * the stage card) goes against the edge of the one before that Jackie leaves it by (the edge nearest
 * his last place, within EDGE px), side by side with their floors meeting (`floorAt`); where one
 * has none, two side-scrolling areas tops level, else lined up with his place on leaving and on
 * entering. A step that leaves by no edge, or whose piece would lie
 * over one already placed, becomes a link (the place left → the place entered) and its piece goes
 * below the rest. A layout the game uses several times in a row of sections (the river's connecting
 * shaft, area `$0F`) is placed for each use, the same picture. Pieces the run never enters go in a
 * row at the bottom. Areas that only reuse an earlier layout (the restart areas `$23`-`$28`) are not
 * drawn.
 *
 * What a player never sees (`unseen`): the pieces the run never shows (from out/levels/seen.json,
 * written by take-pack.ts: the camera's field over the run, in 32-px blocks), whole pieces the run
 * never enters, and the bonus stages, reached only by a bell (STATUS §7).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decodeMap, foldedRows, pieces as levelPieces, type Header, type Piece as LevelPiece } from './level.ts';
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
  /** The piece it is glued to (moving that one moves this one), null when laid on its own. */
  gluedTo: string | null;
  /** The user's shift of it, set by eye on the page (data/joins-user.json). */
  user: { dx: number; dy: number } | null;
}
export interface Link {
  from: { piece: string; x: number; y: number };
  to: { piece: string; x: number; y: number };
}
export interface PageLevel {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
  links: Link[];
}
interface Visit {
  id: string;
  c5: number;
  from: number;
  to: number;
  enter: [number, number];
  exit: [number, number];
  camIn: [number, number];
  camOut: [number, number];
}

const GAP = 48;
/** How near an edge Jackie's last place must be for the next piece to be glued there. */
const EDGE = 160;
const h2 = (n: number) => n.toString(16).padStart(2, '0');

/** The stage an area is in (`$9B5D`), 1-5; 6 the bonus stages; 0 the screens between (not drawn). */
export function stageOf(c5: number): number {
  if (c5 >= 0x2a && c5 <= 0x2e) return 6;
  if (c5 > 0x21) return 0;
  return c5 < 0x0a ? 1 : c5 < 0x0e ? 2 : c5 < 0x11 ? 3 : c5 < 0x18 ? 4 : 5;
}
const STAGE_NAMES = ['', 'Stage 1', 'Stage 2', 'Stage 3', 'Stage 4', 'Stage 5', 'Bonus stages'];

export const size = (h: Header) => ({ w: h.vertical ? 256 : 256 * (h.lastPage + 1), h: h.vertical ? 8 * foldedRows(h.lastPage + 1, h.foldFrom) : 32 * h.rows });

/** The 32-px blocks the run's camera showed, per piece (take-pack.ts). */
const SEEN: Record<string, string[]> = existsSync('out/levels/seen.json') ? JSON.parse(readFileSync('out/levels/seen.json', 'utf8')) : {};
const VISITS: Visit[] = existsSync('out/levels/visits.json') ? JSON.parse(readFileSync('out/levels/visits.json', 'utf8')) : [];
/**
 * The seams set by eye on the workshop's page (its "seams" switch, src/play/player.js → POST /joins):
 * per piece id, the shift { dx, dy } added to where the gluing put it. A piece glued to a shifted one
 * moves with it; a shifted piece is kept where the user put it even over another.
 */
export const USER_JOINS: Record<string, { dx: number; dy: number }> = existsSync('data/joins-user.json')
  ? JSON.parse(readFileSync('data/joins-user.json', 'utf8'))
  : {};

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

/** Every piece by id (sections included, also those that reuse a layout), and its picture. */
const ALL = new Map<string, { piece: LevelPiece; src: string }>();
{
  const drawn = new Map(distinctPieces().map(({ piece, sameAs }) => [piece.id, sameAs ?? piece.id]));
  for (const p of levelPieces()) ALL.set(p.id, { piece: p, src: `${drawn.get(p.id) ?? p.id}.png` });
}
/**
 * The piece a stay is in: `$0732` counts on past an area's last section without a new layout
 * (16-13, 17-11, 27-3 of visits.json), so an id past the list is the last section's.
 */
export function knownId(id: string): string | null {
  if (ALL.has(id)) return id;
  const [e, k] = id.split('-');
  for (let j = Number(k) - 1; j >= 0 && k; j--) if (ALL.has(j ? `${e}-${j}` : e)) return j ? `${e}-${j}` : e;
  return null;
}

/**
 * The floor at the seam, in the piece's pixels: in the piece's edge column (its last one when Jackie
 * leaves by the right, its first when he comes in from the left), the first solid tile (≥ the
 * header's `$B3`, the collision test at `$F943`) from 16 px above his feet (`$0620`) where he leaves
 * or enters, down: what he would land on there. Where that column has nothing solid below him (a pit,
 * spikes), the column under Jackie himself. null when neither has.
 */
const maps = new Map<string, ReturnType<typeof decodeMap>>();
function floorAt(id: string, edge: 'left' | 'right', at: [number, number]): number | null {
  const h = ALL.get(id)!.piece.h;
  if (!maps.has(id)) maps.set(id, decodeMap(h, h.lastPage + 1, h.vertical));
  const m = maps.get(id)!;
  const down = (tx: number) => {
    for (let ty = Math.max(0, (at[1] - 16) >> 3); ty < m.h; ty++) if (m.tiles[ty * m.w + tx] >= h.solid) return ty * 8;
    return null;
  };
  return down(edge === 'left' ? 0 : m.w - 1) ?? down(Math.max(0, Math.min(m.w - 1, at[0] >> 3)));
}

type Rect = { x: number; y: number; w: number; h: number };
/**
 * Two maps overlap by more than a strip: 32 px of slack each way, since a vertical piece's map runs a
 * little past what the camera shows of it (the sky ride's steps enter at y 240 of 480 with the
 * 192-line field, its last 48 px never on screen: without the slack, 9 px over the step before
 * unglued them).
 */
const SLACK = 32;
const overlaps = (a: Rect, b: Rect) =>
  a.x + SLACK < b.x + b.w && b.x + SLACK < a.x + a.w && a.y + SLACK < b.y + b.h && b.y + SLACK < a.y + a.h;

function layStage(stage: number): PageLevel {
  const ids = [...ALL.values()].filter(({ piece }) => stageOf(piece.c5) === stage).map(({ piece }) => piece.id);
  const chain: Visit[] = [];
  for (const v of VISITS) {
    const id = knownId(v.id);
    if (!id || !ids.includes(id)) continue;
    const last = chain[chain.length - 1];
    if (last && last.id === id) (last.exit = v.exit), (last.camOut = v.camOut), (last.to = v.to);
    else chain.push({ ...v, id });
  }
  const placed = new Map<string, Rect>();
  const gluedTo = new Map<string, string>();
  const links: Link[] = [];
  const shift = (id: string, r: Rect): Rect => {
    const u = USER_JOINS[id];
    return u ? { ...r, x: r.x + u.dx, y: r.y + u.dy } : r;
  };
  const bottom = () => Math.max(0, ...[...placed.values()].map((r) => r.y + r.h));
  const left = () => Math.min(0, ...[...placed.values()].map((r) => r.x));
  const sizeOf = (id: string) => size(ALL.get(id)!.piece.h);
  chain.forEach((v, i) => {
    if (placed.has(v.id)) return;
    const s = sizeOf(v.id);
    if (i === 0) return void placed.set(v.id, shift(v.id, { x: 0, y: 0, ...s }));
    const a = chain[i - 1];
    const A = placed.get(a.id)!;
    const [ex, ey] = a.exit;
    const [nx, ny] = v.enter;
    let r: Rect | null = null;
    if (a.c5 === v.c5) {
      // A section switch keeps the screen: the last screen of A is the first of B (Jackie at the same
      // place on it, visits.json), so B lies with its first camera on A's last; it may cover that
      // screen of A and the area's other sections, nothing else (area $16 part 3 comes on part 2's
      // top, where the pan after the boss ends, over part 1's last screen as part 2 does).
      r = { x: A.x + a.camOut[0] - v.camIn[0], y: A.y + a.camOut[1] - v.camIn[1], ...s };
      if (!USER_JOINS[v.id] && [...placed].some(([id, q]) => id !== a.id && ALL.get(id)!.piece.c5 !== v.c5 && overlaps(q, r!))) r = null;
    } else {
      const dist = { right: A.w - ex, left: ex, top: ey, bottom: A.h - ey };
      const edge = (Object.entries(dist) as [keyof typeof dist, number][]).filter(([, d]) => d <= EDGE).sort((p, q) => p[1] - q[1])[0]?.[0];
      const level = !ALL.get(a.id)!.piece.h.vertical && !ALL.get(v.id)!.piece.h.vertical;
      // Side by side, the floors meet: the floor at A's edge and at B's opposite edge (`floorAt`).
      const fa = floorAt(a.id, edge === 'left' ? 'left' : 'right', a.exit);
      const fb = floorAt(v.id, edge === 'left' ? 'right' : 'left', v.enter);
      const side = fa !== null && fb !== null ? A.y + fa - fb : level ? A.y : A.y + ey - ny;
      if (edge === 'right') r = { x: A.x + A.w, y: side, ...s };
      else if (edge === 'left') r = { x: A.x - s.w, y: side, ...s };
      else if (edge === 'top') r = { x: A.x + ex - nx, y: A.y - s.h, ...s };
      else if (edge === 'bottom') r = { x: A.x + ex - nx, y: A.y + A.h, ...s };
      if (r && !USER_JOINS[v.id] && [...placed.values()].some((q) => overlaps(q, r!))) r = null;
    }
    if (r) gluedTo.set(v.id, a.id);
    if (!r) {
      r = { x: left(), y: bottom() + GAP, ...s };
      const u = USER_JOINS[v.id];
      links.push({ from: { piece: a.id, x: A.x + ex, y: A.y + ey }, to: { piece: v.id, x: r.x + (u?.dx ?? 0) + nx, y: r.y + (u?.dy ?? 0) + ny } });
    }
    placed.set(v.id, shift(v.id, r));
  });
  // The pieces the run never enters: a row at the bottom.
  let x = left();
  const y = bottom() + GAP;
  for (const id of ids) {
    if (placed.has(id) || ALL.get(id)!.src !== `${id}.png`) continue;
    const s = sizeOf(id);
    placed.set(id, shift(id, { x, y, ...s }));
    x += s.w + GAP;
  }
  const x0 = Math.min(...[...placed.values()].map((r) => r.x));
  const y0 = Math.min(...[...placed.values()].map((r) => r.y));
  const list: Piece[] = [...placed].map(([id, r]) => {
    const { piece: p, src } = ALL.get(id)!;
    const label = `${STAGE_NAMES[stage]} — area $${h2(p.c5)}${p.section ? ` part ${p.section + 1}` : ''}`;
    return { id, label, src, x: r.x - x0, y: r.y - y0, w: r.w, h: r.h, c5: p.c5, section: p.section, vertical: p.h.vertical, unseen: unseenOf(p, r.w, r.h), gluedTo: gluedTo.get(id) ?? null, user: USER_JOINS[id] ?? null };
  });
  for (const l of links) (l.from.x -= x0), (l.from.y -= y0), (l.to.x -= x0), (l.to.y -= y0);
  return { n: 0, label: STAGE_NAMES[stage], w: Math.max(...list.map((q) => q.x + q.w)), h: Math.max(...list.map((q) => q.y + q.h)), pieces: list, links };
}

export const LEVELS: PageLevel[] = [1, 2, 3, 4, 5, 6].map((stage, i) => ({ ...layStage(stage), n: i + 1 }));

/** The page level and the piece with that id (a stay's id past an area's last section: `knownId`). */
export function placeOf(id: string): { n: number; piece: Piece } | null {
  const k = knownId(id);
  for (const l of LEVELS) for (const piece of l.pieces) if (piece.id === k) return { n: l.n, piece };
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS)
    console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} maps, ${l.links.length} links (${l.links.map((k) => `${k.from.piece}→${k.to.piece}`).join(' ')}), ${l.pieces.reduce((n, p) => n + p.unseen.length, 0)} unseen boxes`);
}
