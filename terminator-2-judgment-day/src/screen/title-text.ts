/**
 * The title's subtitle (STATUS §40): "JUDGMENT DAY" → "BOOZER'S DAY" (was "BAR BOSS DAY", "BOOZER DAY" (§59) and
 * "HANGOVER DAY" (§60) — the user's last word: one boozer's day, as Mother's Day). The line is row 9 of the logo, cells 19-28
 * (x 152-231, y 72-79), tiles $71-$7A — each on that cell only, in the title's own banks (R0 = $16, R1 = $18 at
 * $0000), palette 3 (greys). So only those ten tiles are redrawn; the logo's script is left as it is.
 * The font: letters 5 wide (A 6), 6 tall (y 74-79), 1-pixel strokes shaded black-grey-white (1-2-3). "DAY" is the
 * game's own; B, R, O, S are drawn after its D (the same shading: the left stroke 1 2 3 2 1 1 down, the top bar
 * 1 1 2 3, the bottom 1 1 2 2), A is DAY's.
 */
const ROW = 9, COL0 = 19, COLS = 10, X0 = COL0 * 8, Y0 = ROW * 8;
/** Columns (from x 154, the game's text grid) the subtitle's letters start at: "DAY" stays at 57. */
const ORIGIN = 154;

const GLYPHS: Record<string, string[]> = {
  B: ['1123.', '2...1', '3112.', '2...3', '1...1', '1122.'],
  R: ['1123.', '2...1', '3112.', '2.2..', '1..2.', '1...1'],
  O: ['.123.', '2...1', '3...2', '2...3', '1...1', '.122.'],
  S: ['.1233', '2....', '.122.', '....3', '....1', '1122.'],
  // JUDGMENT's own G, E and N (the game's columns 24-28, 38-42, 44-49).
  G: ['12331', '2....', '3..33', '2...2', '1...1', '13221'],
  E: ['.3211', '2....', '333..', '322..', '2....', '.3221'],
  N: ['31...1', '31...1', '2.3..2', '2.3..2', '1..3.3', '1...33'],
  // H, V and Z drawn to match (the strokes 1-2-3 down, the bars as E's).
  H: ['1...1', '1...2', '2...2', '33332', '2...3', '1...1'],
  V: ['1...1', '2...2', '2...3', '3...2', '.2.2.', '..3..'],
  Z: ['11233', '...2.', '..3..', '.2...', '2....', '13221'],
  // The apostrophe: a short tick at the cap height, bright then dim.
  "'": ['3', '1', '.', '.', '.', '.'],
  // DAY's A as the game has it (columns 63-68; its 68th shares a column with Y's left stroke, left out).
  A: ['12....', '3.2...', '3..1..', '23221.', '1....1', '1.....'],
};

/** Tile t of the title's background → its offset in CHR ROM (R0 = $16, R1 = $18, 2 KB each, at $0000). */
const titleTile = (t: number) => (t < 0x80 ? 0x16 * 0x400 : 0x18 * 0x400) + (t & 0x7f) * 16;

/** The row's pixels (80 x 8, values 0-3) as the ROM has them. */
function readRow(chr: Uint8Array): number[][] {
  const px = Array.from({ length: 8 }, () => new Array(COLS * 8).fill(0));
  for (let c = 0; c < COLS; c++) {
    const o = titleTile(0x71 + c);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px[y][c * 8 + x] = ((chr[o + y] >> (7 - x)) & 1) | (((chr[o + 8 + y] >> (7 - x)) & 1) << 1);
  }
  return px;
}

/** "BOOZER'S DAY": JUDGMENT cleared, the new letters laid, DAY kept. */
export function subtitlePixels(chr: Uint8Array): number[][] {
  const px = readRow(chr);
  const at = (rel: number) => ORIGIN + rel - X0; // the text grid's column → the row's x
  for (let y = 2; y < 8; y++) for (let x = at(0); x < at(56); x++) px[y][x] = 0;
  const lay = (g: string[], rel: number) => g.forEach((row, r) => [...row].forEach((ch, k) => { if (ch !== '.') px[2 + r][at(rel) + k] = Number(ch); }));
  // B O O Z E R ' S, spaced as the game's (5 wide + 1, the apostrophe 1 + 1), the last letter's right edge at 50 as
  // HANGOVER's R had it, so the gap before DAY (at 57) stays the same.
  const WORD = "BOOZER'S";
  const width = [...WORD].reduce((w, ch) => w + GLYPHS[ch][0].length + 1, 0) - 1;
  let x = 51 - width;
  for (const ch of WORD) { lay(GLYPHS[ch], x); x += GLYPHS[ch][0].length + 1; }
  return px;
}

/** The ten tiles redrawn in a ROM (CHR at `chrStart`). */
export function writeSubtitle(rom: Uint8Array) {
  const chrStart = 16 + rom[4] * 16384, chr = rom.subarray(chrStart);
  const px = subtitlePixels(chr);
  for (let c = 0; c < COLS; c++) {
    const o = chrStart + titleTile(0x71 + c);
    for (let y = 0; y < 8; y++) {
      let lo = 0, hi = 0;
      for (let x = 0; x < 8; x++) { const v = px[y][c * 8 + x]; lo |= (v & 1) << (7 - x); hi |= ((v >> 1) & 1) << (7 - x); }
      rom[o + y] = lo; rom[o + 8 + y] = hi;
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { romFile } = await import('../rom.ts');
  const rom = romFile();
  const px = subtitlePixels(rom.subarray(16 + rom[4] * 16384));
  for (const row of px) console.log(row.map((v) => '.123'[v]).join(''));
  void X0; void Y0;
}
