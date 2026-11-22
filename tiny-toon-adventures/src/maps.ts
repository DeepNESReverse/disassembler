/**
 * The maps the page shows (its levels), in the game's order (STATUS §6): one page level per round,
 * its parts (`$F162`) one under another, each part's maps side by side. A piece is a map as its first
 * section draws it (out/levels/<id>.png, src/render.ts); the exits between sections (level.ts
 * `exits`, STATUS §4) are the level's links: the cell that takes the player on, and where the next
 * section starts him, in the page level's pixels. An exit that ends the part is a goal mark.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pieces
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { exits, firstSection, fixed, PARTS, pairOfPart, section } from './level.ts';
import { renderSection } from './render.ts';

export interface Piece {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The sections drawn with this piece (they share its map). */
  sections: number[];
  part: number;
  /** What a player never sees there (STATUS §7), in the piece's pixels. */
  unseen: { x: number; y: number; w: number; h: number; why: string }[];
}
export interface Link {
  from: { piece: string; x: number; y: number };
  /** null: the exit ends the part. */
  to: { piece: string; x: number; y: number } | null;
  section: number;
  dest: number;
}
export interface PageLevel {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
  links: Link[];
}

const GAP = 48;
/** A part's maps wrap onto a new row past this width. */
const LIMIT = 4096;
const h2 = (n: number) => n.toString(16).padStart(2, '0');
/** Round and part of a stage part, from `$F162` (round << 4 | n). */
export const roundOf = (part: number) => fixed(0xf162 + part) >> 4;
export const nOf = (part: number) => fixed(0xf162 + part) & 15;
/** The rounds' names: 5 is "WACKY LAND" on its clear screen (frame 35 900). */
const ROUND_NAMES: Record<number, string> = { 5: 'Round 5 — Wacky Land' };

/** Each part's sections, reached from its first through the exits (as sections-walk.ts). */
export function partSections(part: number): number[] {
  const seen: number[] = [];
  const todo = [firstSection(part)];
  while (todo.length) {
    const s = todo.shift()!;
    if (!s || seen.includes(s)) continue;
    seen.push(s);
    for (const e of exits(s)) if (e.to) todo.push(e.to);
  }
  // Round 5 leaves its loop for section $32 through `$05A1` (STATUS §4).
  if (part === 0x14) seen.push(0x32);
  return seen;
}

/** The sections a part owns on the page: part $13 (round 4's boss) only its own, the loop is round 5's. */
function ownSections(part: number): number[] {
  return part === 0x13 ? [firstSection(part)] : partSections(part);
}

export const PIECES = new Map<string, { part: number; sections: number[]; pair: number }>();
const pieceOfSection = new Map<number, string>();
for (let part = 0; part < PARTS; part++) {
  const p = pairOfPart(part);
  for (const s of ownSections(part)) {
    if (pieceOfSection.has(s)) continue;
    const map = section(s, p).map;
    const id = `m${h2(map)}`;
    if (!PIECES.has(id)) PIECES.set(id, { part, sections: [], pair: p });
    PIECES.get(id)!.sections.push(s);
    pieceOfSection.set(s, id);
  }
}

/** Where a section starts the player, in its map's pixels (`$E8F3`: x screen << 4 | column, y alike). */
const startOf = (s: number, p: number) => {
  const sec = section(s, p);
  return { x: (sec.x >> 4) * 256 + (sec.x & 15) * 16 + (sec.xHalf ? 8 : 0), y: (sec.y >> 4) * 256 + (sec.y & 15) * 16 };
};

export const LEVELS: PageLevel[] = [];
{
  const rounds = new Map<number, number[]>();
  for (let part = 0; part < PARTS; part++) {
    const r = roundOf(part);
    if (!rounds.has(r)) rounds.set(r, []);
    rounds.get(r)!.push(part);
  }
  for (const [r, parts] of [...rounds].sort((a, b) => a[0] - b[0])) {
    const pieces: Piece[] = [];
    let y = 0;
    let wMax = 0;
    for (const part of parts) {
      let x = 0;
      let shelf = 0;
      for (const [id, info] of PIECES) {
        if (info.part !== part) continue;
        const s0 = info.sections[0];
        const sec = section(s0, info.pair);
        const tall = sec.tall ? 432 : sec.vertical ? 240 * sec.screens : 192;
        const w = sec.vertical ? 256 : 256 * sec.screens;
        if (x > 0 && x + w > LIMIT) {
          y += shelf + GAP;
          x = 0;
          shelf = 0;
        }
        const label = `${r}-${nOf(part)}` + (pieces.some((q) => q.part === part) ? ` (section ${h2(s0)})` : '');
        // The camera of a part that scrolls down stops with its top at the last 240-line screen's top
        // (the run's camera: sections 17, 2c, 2e at (screens - 1) × 240, the last room's at 0), and
        // the field is 192 lines: the last 48 lines are never on screen (STATUS §7).
        const unseen =
          sec.vertical || id === 'm20'
            ? [{ x: 0, y: tall - 48, w: 256, h: 48, why: 'below the lowest the camera goes: the field is 192 lines, the screen 240' }]
            : [];
        // Hamton's hidden house: a section record's bytes 5-6 (`$07B4` x, `$07B5` y: column << 4 |
        // screen, row << 4 | screen) are the 16-px cell that takes Buster into his scene (`$B8C2`,
        // STATUS §9); byte 7 the section the game goes on in.
        for (const s of info.sections) {
          const raw = section(s, info.pair).raw;
          if (!raw[5]) continue;
          unseen.push({
            x: (raw[5] & 15) * 256 + (raw[5] >> 4) * 16,
            y: (raw[6] & 15) * 256 + (raw[6] >> 4) * 16,
            w: 16,
            h: 16,
            why: `Hamton’s hidden house: standing here starts his scene (30 carrots for a life), then the game goes on in section ${h2(raw[7])}`,
          });
        }
        pieces.push({ id, label, src: `${id}.png`, x, y, w, h: tall, sections: info.sections, part, unseen });
        x += w + GAP;
        shelf = Math.max(shelf, tall);
      }
      wMax = Math.max(wMax, ...pieces.map((q) => q.x + q.w));
      y += shelf + GAP;
    }
    const at = new Map(pieces.map((q) => [q.id, q]));
    const links: Link[] = [];
    for (const q of pieces) {
      const p = PIECES.get(q.id)!.pair;
      for (const s of q.sections) {
        for (const e of exits(s)) {
          const from = { piece: q.id, x: q.x + e.screen * 256 + e.col * 16 + 8, y: q.y + e.yScreen * 256 + e.row * 16 + 8 };
          if (!e.to) {
            if (!links.some((l) => !l.to && l.from.piece === q.id && l.from.x === from.x && l.from.y === from.y)) links.push({ from, to: null, section: s, dest: 0 });
            continue;
          }
          const tp = pieceOfSection.get(e.to);
          const b = tp ? at.get(tp) : undefined;
          if (!b) continue;
          const st = startOf(e.to, PIECES.get(tp!)!.pair);
          if (links.some((l) => l.dest === e.to && l.from.x === from.x && l.from.y === from.y)) continue;
          links.push({ from, to: { piece: tp!, x: b.x + st.x, y: b.y + st.y }, section: s, dest: e.to });
        }
      }
      void p;
    }
    LEVELS.push({ n: LEVELS.length + 1, label: ROUND_NAMES[r] ?? `Round ${r}`, w: wMax, h: y - GAP, pieces, links });
  }
}

/** The page level and the piece a section is on. */
export function placeOf(s: number): { n: number; piece: Piece } | null {
  const id = pieceOfSection.get(s);
  if (!id) return null;
  for (const l of LEVELS) for (const piece of l.pieces) if (piece.id === id) return { n: l.n, piece };
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const [id, info] of PIECES) {
    const { w, h, px } = renderSection(info.sections[0], info.pair);
    writeFileSync(`out/levels/${id}.png`, encodePng(px, w, h, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} maps (${l.pieces.map((p) => p.label + '=' + p.id).join(', ')}), ${l.links.length} exits`);
}
