/**
 * The maps the page shows (its levels), in the game's order (STATUS §4): the five chapters, `$37` = 0-4,
 * each one map of 2048 × 1152 px. Named as the chapter cards write them ("CHAPTER 1 : STAIRWAY TO
 * HEAVEN", bank 5, file offset `$171C5`; the card is on screen at movie frame 56 for chapter 1, 1729
 * for chapter 2, 3103, 5452, 8507). A chapter has no areas of its own: the loader runs once per chapter and the
 * whole chapter is one map (chapter 1's street lies along its bottom, the store above it), so nothing
 * is glued.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { CHAPTERS, COLS, ROWS } from './level.ts';
import { chapterFile, renderChapter } from './render.ts';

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
  /** The chapter as its card writes it. */
  label: string;
  /** `$37`. */
  chapter: number;
  w: number;
  h: number;
  pieces: Piece[];
}

export const LEVELS: PageLevel[] = CHAPTERS.map((c) => {
  const w = COLS * 16;
  const h = ROWS * 16;
  const id = chapterFile(c).replace('.png', '');
  return { n: c.index + 1, label: c.title, chapter: c.index, w, h, pieces: [{ id, label: c.title, src: chapterFile(c), x: 0, y: 0, w, h }] };
});

/** The page level of a chapter (`$37`), null between chapters (5 = the ending, 6 = blank). */
export const placeOf = (chapter: number): PageLevel | null => LEVELS[chapter] ?? null;

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const c of CHAPTERS) {
    const { w, h, px } = renderChapter(c);
    writeFileSync(`out/levels/${chapterFile(c)}`, encodePng(px, w, h, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h} → out/levels/${l.pieces[0].src}`);
}
