/**
 * Fist of the North Star's stages as the cartridge stores them (STATUS §4). Everything is read from
 * the ROM in place; the routines named are in the fixed bank ($C000-$FFFF, PRG $1C000).
 *
 * - **The stage**: `$00EE` (0-7). The card "STAGE n" prints `$EE`+1 (`$CFFA`), and its name is text
 *   record `$EE` of bank 5's table `$803A` (`$8000`); the map routines use `$EF` = min(`$EE`, 7)
 *   (`$D3D4`, `$D6D3`). Checked on the run: cards at frames 3030 / 6560 / 9540 / 10770 / 14990
 *   (src/experiments/route-extent.ts, out/stills).
 * - **The route** (`$D47C`): a list of half-screens per stage, pointer `$D48F[$EE]`. Entry `$28`
 *   (the half being drawn at the right edge, `INC $28` at `$D738`) is `$17`: page `$17 >> 1`, its
 *   left (`$17 & 1` = 0) or right half. A stage's list runs to the next stage's pointer; stage 8's
 *   (`$D60B`) to `$D60F`. The TAS's highest `$28` per stage equals that length for stages 1, 3, 4, 5,
 *   7, 8 (src/experiments/route-extent.ts).
 * - **The page** (`$D98C`, `$D9CF`): 16 × 12 metatiles of 16 × 16 (256 × 192 px), row-major, stride
 *   16; pointer `$DBF5[$EF × 32 + page × 2]`, all in bank 1 (`$8000-$BFFF` = PRG `$4000`; vram-origins
 *   over each stage: the column writer `$D665` reads PRG `$4000-$7FFF`). The page count of a stage
 *   is (its attribute pointer − its first page pointer) / `$C0`.
 * - **The metatile** (`$D9CF`): 4 bytes at `$DA4D[$EF]` + 4 × block: left column top, bottom, right
 *   column top, bottom. The NMI writes a column of 24 tiles from `$0200` to nametable row 6 on
 *   (`$D659`: `$20C0` + column).
 * - **The attributes** (`$DA5D`, `$D73E`): per page 8 columns × 7 rows of attribute bytes (stride 8),
 *   pointer `$DCF5[$EF × 32 + page × 2]`, written to `$23C8` on (attribute rows 1-7); the top row's
 *   upper quadrants are forced to palette 3 (`ORA #$0F`, the status bar's rows 4-5).
 * - **The tiles**: CHR RAM. The background is the pattern table `$0000` (`$2000` = `$08`, `$D677`):
 *   `$0000-$07FF` from bank 6 `$8000` (`$C0F8`), `$0800-$0FFF` from bank 6 page `$C29B[$EE]` (`$C10D`;
 *   the loader `$DE44` copies 2 KB).
 * - **The colours** (`$D7C8`): palettes 0-2 from `$D882[stage]` (9 bytes), palette 3 = `$D8CE`,
 *   colour 0 = `$0F`. Stage n uses entry n: matched with FCEUX's `$0230-$023F` over the whole run
 *   (src/experiments/stage-palettes.ts).
 */
import { romFile } from './rom.ts';

const rom = romFile();
export const PRG = rom.subarray(16, 16 + 0x20000);
const fixed = (a: number) => PRG[0x1c000 + a - 0xc000];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);
const bank = (b: number, a: number) => PRG[b * 0x4000 + (a & 0x3fff)];

/** The stages' names as the cards print them (bank 5, text table `$803A`, records 0-7). */
export const NAMES = [
  "Bask's County Capital",
  "Gayler's City Group",
  'Traitor Concentration Camp',
  "Solia's Army",
  'The Imperial Capital Gate',
  "Jakko's Army",
  'Kenshiro vs. Falco',
  'Kenshiro vs. Shula',
];

/** The card's text, decoded (each byte + $36 is ASCII; `c` an apostrophe, `^` a hyphen, `6` a space). */
export function cardText(stage: number): string[] {
  const b5 = (a: number) => bank(5, a);
  let a = b5(0x803a + 2 * stage) | (b5(0x803b + 2 * stage) << 8);
  const lines: string[] = [];
  for (;;) {
    a += 2;
    let s = '';
    let c: number;
    while ((c = b5(a++)) < 0xfe) s += String.fromCharCode(c + 0x36);
    lines.push(s.replace(/c/g, "'").replace(/6/g, ' ').replace(/\^/g, '-').replace(/`/g, '.'));
    if (c === 0xff) break;
  }
  return lines;
}

export interface Stage {
  stage: number;
  name: string;
  /** The route: one half-page id (`$17`) per 128 px. */
  route: number[];
  /** Page pointers (CPU, bank 1). */
  pages: number[];
  attrs: number[];
  metatiles: number;
  chrPage: number;
  /** BG palette, 16 NES colour indices. */
  palette: number[];
}

export function stage(n: number): Stage {
  const seq = (k: number) => fixedWord(0xd48f + 2 * k);
  const len = seq(n + 1) - seq(n);
  const route = Array.from({ length: len }, (_, i) => fixed(seq(n) + i));
  const pages0 = fixedWord(0xdbf5 + n * 32);
  const attrs0 = fixedWord(0xdcf5 + n * 32);
  const count = (attrs0 - pages0) / 0xc0;
  const pages = Array.from({ length: count }, (_, k) => fixedWord(0xdbf5 + n * 32 + 2 * k));
  const attrs = Array.from({ length: count }, (_, k) => fixedWord(0xdcf5 + n * 32 + 2 * k));
  const p = fixedWord(0xd882 + 2 * n);
  const nine = Array.from({ length: 9 }, (_, j) => fixed(p + j));
  const p3 = Array.from({ length: 4 }, (_, j) => fixed(0xd8ce + j));
  const palette = [0x0f, ...nine.slice(0, 3), 0x0f, ...nine.slice(3, 6), 0x0f, ...nine.slice(6, 9), 0x0f, ...p3.slice(1)];
  return { stage: n, name: NAMES[n], route, pages, attrs, metatiles: fixedWord(0xda4d + 2 * n), chrPage: fixed(0xc29b + n), palette };
}

/** The stage's background as the game draws it: tiles and palettes of the field (rows 6-29 of the nametable). */
export interface MapData {
  w: number; // in tiles
  h: number;
  tiles: Uint8Array;
  pals: Uint8Array;
}

export const FIELD_ROWS = 24;

export function decodeMap(s: Stage): MapData {
  const w = s.route.length * 16;
  const h = FIELD_ROWS;
  const tiles = new Uint8Array(w * h);
  const pals = new Uint8Array(w * h);
  for (let i = 0; i < s.route.length; i++) {
    const half = s.route[i];
    const page = half >> 1;
    if (page >= s.pages.length) throw new Error(`stage ${s.stage + 1}: half ${half} past its ${s.pages.length} pages`);
    for (let c = 0; c < 8; c++) {
      const mc = (half & 1) * 8 + c;
      for (let row = 0; row < 12; row++) {
        const block = bank(1, s.pages[page] + row * 16 + mc);
        const mt = s.metatiles + block * 4;
        const tx = i * 16 + c * 2;
        const quad = [bank(1, mt), bank(1, mt + 1), bank(1, mt + 2), bank(1, mt + 3)];
        tiles[(row * 2) * w + tx] = quad[0];
        tiles[(row * 2 + 1) * w + tx] = quad[1];
        tiles[(row * 2) * w + tx + 1] = quad[2];
        tiles[(row * 2 + 1) * w + tx + 1] = quad[3];
      }
    }
    for (let ty = 0; ty < h; ty++) {
      const nr = ty + 6; // nametable row
      const ar = (nr >> 2) - 1;
      for (let x = 0; x < 16; x++) {
        const ac = (half & 1) * 4 + (x >> 2);
        let a = bank(1, s.attrs[page] + ar * 8 + ac);
        if (ar === 0) a |= 0x0f;
        const shift = ((nr >> 1) & 1) * 4 + ((x >> 1) & 1) * 2;
        pals[ty * w + i * 16 + x] = (a >> shift) & 3;
      }
    }
  }
  return { w, h, tiles, pals };
}

/** The background pattern table ($0000-$0FFF) the stage loads into CHR RAM. */
export function chr(s: Stage): Uint8Array {
  const out = new Uint8Array(0x1000);
  out.set(PRG.subarray(0x18000, 0x18800), 0);
  const src = 0x18000 + ((s.chrPage << 8) & 0x3fff);
  out.set(PRG.subarray(src, src + 0x800), 0x800);
  return out;
}

/**
 * The stage's sections (`$2D`, `$D3FE`): per section the camera's pages from `$1C` + 1 to `$1D`
 * (table `$D41A[$EE]`, a pair a section; `$FF` = from page 0). A section is the route's pixels
 * [(lo + 1) × 256, (hi + 1) × 256); together they are the whole route (stage 2: 10 sections,
 * 64 halves; stage 6: 7, 116).
 */
export interface Section { k: number; from: number; to: number }
export function sections(n: number): Section[] {
  const p = fixedWord(0xd41a + 2 * n);
  const next = fixedWord(0xd41a + 2 * (n + 1));
  const count = Math.max(1, (next - p) / 2);
  return Array.from({ length: count }, (_, k) => {
    const lo = fixed(p + 2 * k), hi = fixed(p + 2 * k + 1);
    return { k, from: lo === 0xff ? 0 : (lo + 1) * 256, to: (hi + 1) * 256 };
  });
}

/**
 * The stairs and doors (`$E1F7`): a list a stage at `$E359[$EE]` (none for `$EE` 0, 3, 4: `$E20A`),
 * 4 bytes each — the page and x where it stands, the section it leads to, its kind (`$E0`: 0 up —
 * the hero leaves the field's top, `$32` < `$2F`; 1 down — its bottom, `$32` ≥ `$F0`; 2 a door —
 * Up held, `$E287`); `$FF` ends it. Where it leads (`$E2A0`): `$E305[$EE]`, 2 bytes an entry, the
 * camera's page (`$27`, `$28` = page × 2) and the hero's screen x (`$30`); `$2D` = the section.
 */
export interface Stair { i: number; x: number; to: number; kind: 0 | 1 | 2; page: number; heroX: number }
export function stairs(n: number): Stair[] {
  if (n === 0 || n === 3 || n === 4 || n > 6) return [];
  const list = fixedWord(0xe359 + 2 * n), dest = fixedWord(0xe305 + 2 * n);
  const out: Stair[] = [];
  for (let i = 0, a = list; fixed(a) !== 0xff && i < 64; i++, a += 4)
    out.push({ i, x: fixed(a) * 256 + fixed(a + 1), to: fixed(a + 2), kind: fixed(a + 3) as 0 | 1 | 2, page: fixed(dest + 2 * i), heroX: fixed(dest + 2 * i + 1) });
  return out;
}
