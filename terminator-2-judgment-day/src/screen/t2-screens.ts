/**
 * Terminator 2's still screens for the screen swap (STATUS §40): where each is seen on the headless NES and what
 * of it is the picture.
 *   title — the head (half man, half robot) with the logo: the TAS's pads off from 1 012, seen at 1 100.
 *   hand  — the T-800 raising his hand, between level 2's "Target acquired" and the hospital: the run passes it
 *           in 50 frames (12 633-12 683); pads off from 12 634, seen at 12 720. Its text below the picture is
 *           drawn from other banks (a raster split), and our own split (line 88, lands on 92) gives the lower
 *           rows borrowed ones: so the picture's top banks are read at line 40 (100 read the borrowed).
 *   head  — the T-800's head alone, in the dialogue after level 2 (with John's face, left alone from 12 440: the
 *           head from 13 853, nametable 1): the game's own is the hand's rectangle cut down (its columns 10-24,
 *           rows 1-19, the same tiles), so ours is too — drawn where it lies in the hand (column 12, row 2: the
 *           script's $242A made $244C, so the colour blocks and the split fall as the hand's), not edited apart.
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { capture, lowBanks, type Screen } from './screen.ts';
import { hookSplit, type TitleSplit } from './title-split.ts';
import { hookMoveEvent, pictureOn } from './picture.ts';
import { T2_HAND_RECT, T2_TITLE_RECT, type Rect } from './layout.ts';

export interface StillScreen {
  name: string;
  /** Pads off from here (the screen left to stand), and the frame it is taken at. */
  idleFrom: number;
  frame: number;
  /** The scanline whose CHR banks are the picture's. */
  line: number;
  /** The picture's background palettes and sprite palettes (repainted; the rest is kept). */
  bg: number[];
  sp: number[];
  /** Its nametable's raw rectangle in ROM (the `$C950` format: width, height, tiles row by row). */
  rect: Rect;
  /** Its background's banks ($B1, $B2: R0, R1) — how the screen is told (title-split.ts). */
  banks: [number, number];
  /**
   * The background's banks switched partway down (title-split.ts): the event's line, the borrowed banks, the first
   * row drawn wholly from them (the switch lands 4 lines below the event: inside the row before), and the row the
   * game switches on its own again (text below the picture), if any.
   */
  split?: TitleSplit & { fromRow: number; toRow?: number };
  /**
   * CHR banks of its own lent only while it shows, with no split (the ending: its new face's tiles in bank $61, whose
   * other tiles are John's sprites and the bike's skin — §57): `count` 1K banks from `bank`.
   */
  lend?: { bank: number; count: number };
  /**
   * Told by more than its banks (picture.ts — the hand and the head share theirs): the nametable it is drawn in and
   * shown from, and its rectangle's address in bank 5 (the one the script draws there).
   */
  nt?: number;
  rectAt?: number;
  /** One of the game's raster events moved while it shows (picture.ts hookMoveEvent). */
  moveEvent?: { type: number; from: number; to: number };
  /**
   * Made from another screen's build, not edited (the head: the hand's rectangle cut down): the rows and columns of
   * that one's rectangle it takes, and where the script's PPU address for it lies in the file (its new value is
   * this screen's col / row).
   */
  from?: { screen: string; col: number; row: number; ppuAt?: number; hideAreas?: { x0: number; y0: number; x1: number; y1: number }[] };
}

export const SCREENS: Record<string, StillScreen> = {
  // Split at line 128 (lands on 132, the middle of row 16): rows 17 on from banks $5C-$5F — 4 KB the TAS never
  // shows (src/experiments/bank-first-use.ts → runs/bank-first-use.txt); the script lends them to the title only.
  title: { name: 'title', idleFrom: 1012, frame: 1100, line: 100, bg: [0, 2], sp: [1, 2], rect: T2_TITLE_RECT, banks: [0x16, 0x18], split: { line: 128, bank: 0x5c, fromRow: 17 } },
  // Shown three times: after level 2 (12 633), and before Cyberdyne's parts (17 464, 18 552) — one picture. Split
  // at line 88 (lands on 92, the middle of row 11): rows 12-21 take R0 from $5A-$5B (the last 2 KB the TAS never
  // shows, beside the title's), R1 the game's; the game's own event at line 172 switches to the text's banks.
  // The attract sequence's last picture ("THE BATTLE FOR TOMORROW BEGINS TODAY": the T-800 on the motorbike, left
  // alone from the title ~4 590-5 294): a 21 x 22 rectangle at col 9, row 8 (header at file $B4A1, bank 5, drawn by
  // $C98D); its banks are R0 $5A, R1 $5C — the ones the title and the hand borrow (they give its bytes back); lines
  // 32-96 take R1 from the text's banks 0/1, so its rows 8-11 can have tiles 00-7F only; its face and hands are 40
  // sprites of palette 3 over the greys.
  bike: { name: 'bike', idleFrom: 1012, frame: 4800, line: 150, bg: [0, 3], sp: [3], rect: { rom: 0xb4a3, col: 9, row: 8, w: 21, h: 22 }, banks: [0x5a, 0x5c] },
  // The ending (§57): the T-800 lowered on the chain into the steel — rectangle $B661 (21 x 23, header at file $B671,
  // bank 5) at column 6, row 0, banks R0 $5E, R1 $60 (R0's are the title's lent ones: built before it, so the base it
  // gives back is ours), one palette (0F 06 17 38); the TAS to its end, then no pad: on from 45 799, the vertical
  // scroll sinking it; the text below from line 198 in banks 0/1.
  // The story's robot (§60): rectangle $B2B4 (25 x 19, the last row the attribute table's: left alone) at column 4,
  // row 12, banks R0 $12, R1 $14, palette 0 (0F 0C 1C 2C); its top and the head's top are sprites (tiles C1-CA,
  // palettes 0 and 2). The same rectangle at row 19 on the mission screens (R0 $12, R1 $00 the font: rows 19-29
  // show its first 11 rows, so those take tiles 00-7F only), in orange: `mission`, made from this one.
  story: { name: 'story', idleFrom: 1012, frame: 2700, line: 150, bg: [0], sp: [0, 2], rect: { rom: 16 + 5 * 0x2000 + 0x12b6, col: 4, row: 12, w: 25, h: 18 }, banks: [0x12, 0x14] },
  mission: { name: 'mission', idleFrom: 1070, frame: 1900, line: 180, bg: [0], sp: [0, 2], rect: { rom: 16 + 5 * 0x2000 + 0x12b6, col: 4, row: 19, w: 25, h: 11 }, banks: [0x12, 0x00], from: { screen: 'story', col: 0, row: 0, hideAreas: [{ x0: 32, y0: 128, x1: 232, y1: 240 }] } },
  ending: { name: 'ending', idleFrom: 42840, frame: 45840, line: 100, bg: [0], sp: [], rect: { rom: 16 + 5 * 0x2000 + 0x1663, col: 6, row: 0, w: 21, h: 23 }, banks: [0x5e, 0x60], lend: { bank: 0x61, count: 1 } },
  hand: { name: 'hand', idleFrom: 12634, frame: 12720, line: 40, bg: [0, 3], sp: [0, 3], rect: T2_HAND_RECT, banks: [0x50, 0x52], split: { line: 88, bank: 0x5a, keepR1: true, fromRow: 12, toRow: 22 }, nt: 0, rectAt: 0xae80 },
  // The head: 15 x 19 (header at file $BCE7, bank 5; the script's `8B D7 BC 2A 24` at file $1B79D, bank 13), shown
  // from nametable 1 with the hand's banks; the hand's split, and the game's switch to the text (type $13, line 160 —
  // in the head's last row now) moved to 168. Its sprites are the hand's, 16 left and 8 up: blanked with them.
  head: { name: 'head', idleFrom: 12440, frame: 13900, line: 40, bg: [0, 3], sp: [2], rect: { rom: 16 + 5 * 0x2000 + 0x1cd9, col: 12, row: 2, w: 15, h: 19 }, banks: [0x50, 0x52], split: { line: 88, bank: 0x5a, keepR1: true, fromRow: 12, toRow: 22 }, nt: 1, rectAt: 0xbcd7, moveEvent: { type: 0x13, from: 160, to: 168 }, from: { screen: 'hand', col: 10, row: 1, ppuAt: 0x1b7a0 } },
};

/** The screen's "is it on" for the hooks (picture.ts): its banks, and its nametable and rectangle if it has them. */
export const onOf = (m: Machine, s: StillScreen) => pictureOn(m, { banks: s.banks, nt: s.nt, rectAt: s.rectAt });

export function screenRun(s: StillScreen, machine?: Machine) {
  const run = new Run(machine);
  for (let f = s.idleFrom; f <= s.frame + 2; f++) run.pads[f] = 0;
  run.to(s.frame);
  return run;
}

export function stillScreen(s: StillScreen, machine?: Machine): Screen {
  if (!s.split) return capture(screenRun(s, machine).m, undefined, s.line, s.nt);
  // Split: the run with the switch hooked in; the top's pattern tables from its banks (the PPU's own copy at the
  // frame's end is the low banks'), the low banks from CHR ROM, and the rows below the switch numbered 256 on.
  const m = machine ?? new Machine(romFile());
  hookSplit(m, s.split, onOf(m, s));
  if (s.moveEvent) hookMoveEvent(m, onOf(m, s), s.moveEvent);
  const sc = capture(screenRun(s, m).m, undefined, s.line, s.nt);
  const chrRom = m.cart.chr, chr = new Uint8Array(0x2000);
  sc.chrSlots.forEach((o, k) => chr.set(chrRom.subarray(o, o + 0x400), k * 0x400));
  const nametable = sc.nametable.slice(), toRow = s.split.toRow ?? 30;
  for (let i = s.split.fromRow * 32; i < toRow * 32; i++) nametable[i] += 256;
  const b = s.split.bank, banks = s.split.keepR1 ? [b, b + 1, s.banks[1], s.banks[1] + 1] : [b, b + 1, b + 2, b + 3];
  return { ...sc, chr, nametable, low: lowBanks(chrRom, banks, s.split.fromRow, toRow) };
}

/**
 * The screen as the PPU itself drew it (its own frame, 256 x 240 RGB) — the build's check of the cartridge: a
 * capture is redrawn from what we think the banks are, the PPU's frame is what they are (a split screen's top
 * read from the wrong line once passed the first and not the second).
 */
export function stillFrame(s: StillScreen, machine?: Machine): Uint32Array {
  const m = machine ?? new Machine(romFile());
  if (s.split) hookSplit(m, s.split, onOf(m, s));
  if (s.moveEvent) hookMoveEvent(m, onOf(m, s), s.moveEvent);
  screenRun(s, m);
  return (m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels.slice();
}
