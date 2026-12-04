/**
 * A stage's field, decoded from the cartridge the way the game builds its nametable columns
 * (STATUS §4).
 *
 * Every stage runs the same engine from its own 16 KB bank at `$8000`, whose header gives:
 *   $800A  the layout: the stage's screens one after another, row by row (`$82` screens a row),
 *          each screen 64 bytes = 8 columns × 8 block numbers, top to bottom
 *          (`$F0DC-$F13E`: screen = `$85` + `$87` × `$82`, column = camera x / 32);
 *   $800C  the attributes: one attribute byte per block number (`$F6EE`: `LDA ($16),Y / TAY /
 *          LDA ($0A),Y`), so a block is exactly one 32 × 32 attribute cell;
 *   $800E  the blocks: 16 tile numbers per block number, four rows of four (`$F66C`: column c of
 *          block b is bytes b × 16 + c, + 4, + 8, + 12).
 * A screen is 256 × 240: the column `$F66C` writes is 30 tiles, the eighth block's top half
 * (`LDA #$1E` count, `DEC $07 / BEQ` after the eighth block's first two tiles); the vertical scroll
 * wraps at 240 (`$F643 CMP #$F0`).
 *
 * The screen grid's size is set by each stage's own start code (`$80`/`$81` the last column/row,
 * `$C06B-$C075` adds one: stage 1's `$C2CF-$C2D5`), read here off the game (`stage-info.ts`).
 */
import { romFile } from './rom.ts';

const rom = romFile();
export const PRG = rom.subarray(16, 16 + 0x20000);
export const CHR = rom.subarray(16 + 0x20000, 16 + 0x40000);

export type Stage = {
  /** The stage number, `$00B2`. */
  n: number;
  /** The PRG offset of the bank the stage runs at `$8000`. */
  bank: number;
  /** Screens a row and rows (`$82`, `$83`). */
  cols: number;
  rows: number;
  /** The bank set (`$EA2A`, table `$D034`) the stage starts with, and where the game asks for it. */
  set: number;
  setAt: string;
  /** The CHR offset of the 4 KB background bank (the set's CHR1: the stages draw the background from $1000) and the background palette (the stage bank's `$A001-$A010`, copied by `$C0A5-$C0B7`). */
  chr: number;
  palette: number[];
};

const fixed = (a: number) => PRG[0x1c000 + a - 0xc000];
/** A bank set's CHR1 (`$EA2A`: count, first register, values; register 1 is `$C000`, CHR1), in bytes. */
function setChr1(set: number): number {
  const p = fixed(0xd034 + 2 * set) | (fixed(0xd035 + 2 * set) << 8);
  const first = fixed(p + 1);
  const at = 1 - first;
  if (at < 0 || at >= fixed(p)) throw new Error(`set ${set} leaves CHR1 alone`);
  return fixed(p + 2 + at) * 0x1000;
}

/** The banks and grids off the game at play (`stage-info.ts`); the sets from their callers (STATUS §4). */
const STAGE_LIST: Omit<Stage, 'chr' | 'palette'>[] = [
  { n: 1, bank: 0x10000, cols: 9, rows: 3, set: 0x13, setAt: '$C2C7' },
  { n: 2, bank: 0x04000, cols: 1, rows: 26, set: 0x03, setAt: '$C194' },
  { n: 3, bank: 0x00000, cols: 25, rows: 1, set: 0x00, setAt: 'bank 0 $AFC5, by $9A' },
  { n: 4, bank: 0x08000, cols: 9, rows: 3, set: 0x05, setAt: '$C1ED' },
  { n: 5, bank: 0x0c000, cols: 31, rows: 1, set: 0x0c, setAt: '$C26C' },
  { n: 6, bank: 0x14000, cols: 7, rows: 4, set: 0x15, setAt: '$C34D' },
];
export const STAGES: Stage[] = STAGE_LIST.map((s) => ({
  ...s,
  chr: setChr1(s.set),
  palette: [...PRG.subarray(s.bank + 0x2001, s.bank + 0x2011)],
}));

/** A byte of the stage's bank at CPU address `a` ($8000-$BFFF). */
export const peek = (s: Stage, a: number) => PRG[s.bank + (a - 0x8000)];
const word = (s: Stage, a: number) => peek(s, a) | (peek(s, a + 1) << 8);

export type Field = {
  stage: Stage;
  /** In tiles: 32 a screen across, 30 a screen down. */
  width: number;
  height: number;
  /** Tile numbers and palette numbers (0-3), row-major, width × height. */
  tiles: Uint8Array;
  pals: Uint8Array;
  /** The block number under each tile. */
  blocks: Uint8Array;
};

export function decode(stage: Stage): Field {
  const layout = word(stage, 0x800a);
  const attrs = word(stage, 0x800c);
  const blockTiles = word(stage, 0x800e);
  // The layout runs up to the attribute table: 64 bytes a screen. Only stage 3 has more screens than
  // its grid, two after its 25 (the boss room, `$B7D3-$B7F2` in its bank); a one-row field keeps them on its row.
  const total = (attrs - layout) / 64;
  const cols = stage.rows === 1 ? total : stage.cols;
  if (cols * stage.rows !== total) throw new Error(`stage ${stage.n}: ${total} screens in the layout, grid ${stage.cols} × ${stage.rows}`);
  const width = cols * 32;
  const height = stage.rows * 30;
  const tiles = new Uint8Array(width * height);
  const pals = new Uint8Array(width * height);
  const blocks = new Uint8Array(width * height);
  for (let row = 0; row < stage.rows; row++)
    for (let col = 0; col < cols; col++) {
      const screen = layout + (row * cols + col) * 64;
      for (let c = 0; c < 8; c++)
        for (let b = 0; b < 8; b++) {
          const block = peek(stage, screen + c * 8 + b);
          const attr = peek(stage, attrs + block);
          for (let ty = 0; ty < 4; ty++) {
            const y = b * 4 + ty;
            if (y >= 30) continue;
            for (let tx = 0; tx < 4; tx++) {
              const i = (row * 30 + y) * width + col * 32 + c * 4 + tx;
              tiles[i] = peek(stage, blockTiles + block * 16 + ty * 4 + tx);
              // The attribute byte's quarter: bits 0-1 top left, 2-3 top right, 4-5 bottom left, 6-7 bottom right.
              pals[i] = (attr >> (((ty >> 1) << 2) | ((tx >> 1) << 1))) & 3;
              blocks[i] = block;
            }
          }
        }
    }
  return { stage, width, height, tiles, pals, blocks };
}
