/**
 * Every row and every attribute row the game builds over the run, against the decoder (level.ts):
 * - at `$E6E3` (`$F19F` done) the 64 tiles at `$022C` against `fieldRow($16 - $0A, $1A & $1F)`,
 *   and `$1A`'s nametable bit against the page's;
 * - at `$E7B7` (the 8 attribute bytes at `$02AC` built) against `attribute(page, …)`, mixed as the
 *   game mixes two bytes when the window is off a 4-column boundary.
 *   node --experimental-strip-types --no-warnings src/check-rows.ts [to]
 */
import { Run } from './run.ts';
import { attribute, fieldRow, rowCode } from './level.ts';

const to = Number(process.argv[2] ?? 9554);
const run = new Run();
const ram = run.m.ram;
let rows = 0;
let rowBad = 0;
let attrs = 0;
let attrBad = 0;
let mixed = 0; // of them, with the window off a 4-column boundary
const seen = new Set<string>();
run.m.hooks.exec = (pc) => {
  if (pc === 0xe6e3) {
    const page = ram[0x16] - (ram[0x0a] ? 1 : 0);
    const code = ram[0x1a];
    const row = code & 0x1f;
    const want = fieldRow(page, row);
    const got = ram.subarray(0x22c, 0x22c + 64);
    rows++;
    seen.add(`${page}:${row}`);
    const diff = [...want].filter((v, i) => v !== got[i]).length;
    if (diff || rowCode(page, row) !== code) {
      rowBad++;
      if (rowBad <= 8) console.log(`frame ${run.frame + 1}: page ${page} row ${row} code $${code.toString(16)}: ${diff} tiles differ`);
    }
  }
  if (pc === 0xe7b7) {
    const page = ram[0x16] - (ram[0x0a] ? 1 : 0);
    const scroll = ram[0x17];
    const r = (ram[0x18] >> 2) & 7;
    // `$E774`: Y = row * 16 + window's first attribute column, X = that column - 4 (mod 8); byte k
    // is the source's Y + k (running on into the next row), but the first: with the window 1-2
    // columns into a square, its right halves from Y and its left from Y + 8 (`$E7FD`); 3 columns
    // in, all from Y + 8 (`$E7EF`).
    const src = (y: number) => attribute(page, r + (y >> 4), y & 15);
    const y0 = (scroll & 0x3c) >> 2;
    const x0 = (y0 - 4) & 7;
    attrs++;
    if (scroll & 3) mixed++;
    let diff = 0;
    for (let k = 0; k < 8; k++) {
      const y = y0 + k;
      const off = scroll & 3;
      const want = k > 0 || off === 0 ? src(y) : off === 3 ? src(y + 8) : (src(y) & 0xcc) | (src(y + 8) & 0x33);
      if (ram[0x2ac + ((x0 + k) & 7)] !== want) diff++;
    }
    if (diff) {
      attrBad++;
      if (attrBad <= 8) console.log(`frame ${run.frame + 1}: page ${page} attribute row ${r}: ${diff} bytes differ`);
    }
  }
};
run.to(to);
console.log(`${rows} rows built, ${rowBad} differ; ${seen.size} distinct page rows`);
console.log(`${attrs} attribute rows built (${mixed} with the window off a 4-column boundary), ${attrBad} differ`);
