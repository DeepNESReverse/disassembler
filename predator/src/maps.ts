/**
 * The maps the page shows (its levels), in the game's order (STATUS §4): the thirty stages by their
 * number, as the cards before them name them ("STAGE 5" for `$000D` = 4, frame 11 540). A stage of
 * several sections is one picture, its sections one under another (render.ts). The big stages
 * ("BIG MODE 1"-"6" on their cards, frame 7 990) are one-screen arenas, the big hero drawn in the
 * background's tiles over a plain colour and a floor: no map to draw, the run passes them by.
 * Each level's way out: the stage records' two next records (level.ts `exits`), as text.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { walk, ROWS, type Stage } from './level.ts';
import { GAP, renderStage, stageFile } from './render.ts';

export interface Piece {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PageLevel {
  n: number;
  /** The stage's name as its card writes it. */
  label: string;
  stage: number;
  w: number;
  h: number;
  /** Where each section starts on the picture (y). */
  tops: number[];
  pieces: Piece[];
  /** The stages this one leads to (the way out, then the other way out when there is one). */
  next: string[];
}

const { stages, bigs } = walk();
const byRecord = new Map(stages.map((s) => [s.record, s]));
/** The name of what a record address leads to: a stage, a big stage (through `$FE`), or the end. */
function nameOf(record: number, fixedByte: (a: number) => number): string {
  const s = byRecord.get(record);
  if (s) return `Stage ${s.number + 1}`;
  // A stage leads into the chain itself (`$FF`, stage 6 → `$FE81`) or through a `$FE` record.
  if (fixedByte(record) === 0xfe || fixedByte(record) === 0xff) {
    const entry = fixedByte(record) === 0xff ? record : fixedByte(record + 1) | (fixedByte(record + 2) << 8);
    const b = bigs.find((x) => x.entry === entry);
    return b ? `Big Mode ${b.number - 0x7f}` : 'a big stage';
  }
  return 'the end';
}

import { prg } from './level.ts';
const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];

export const LEVELS: PageLevel[] = stages.map((s: Stage, i) => {
  const sectionH = ROWS * 8;
  const tops = s.sections.map((_, k) => k * (sectionH + GAP));
  const h = tops[tops.length - 1] + sectionH;
  const id = stageFile(s.number).replace('.png', '');
  const next = [...new Set(s.exits.map((e) => nameOf(e, fixed)))];
  return {
    n: i + 1,
    label: `Stage ${s.number + 1}`,
    stage: s.number,
    w: s.width,
    h,
    tops,
    pieces: [{ id, label: `Stage ${s.number + 1}`, src: stageFile(s.number), x: 0, y: 0, w: s.width, h }],
    next,
  };
});

/** The page level of a stage (`$000D`). */
export function placeOf(stage: number): PageLevel | null {
  return LEVELS.find((l) => l.stage === stage) ?? null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const s of stages) {
    const { w, h, px } = renderStage(s);
    writeFileSync(`out/levels/${stageFile(s.number)}`, encodePng(px, w, h, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.tops.length} section(s), on to ${l.next.join(' / ')}`);
}
