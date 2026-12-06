/**
 * Every place the camera can be in Dirty Harry's three levels, read from the cartridge (STATUS §4).
 *
 *   node --experimental-strip-types --no-warnings src/rooms.ts          // the catalogue, one line a place
 *
 * Words used here:
 * - **column**: a map column (16 px), the unit of `$E6/$E7`, the camera's column: `$E6/$E7` =
 *   floor((camera x − 256) / 16) (frames 1515-1710 of our pad script: camera 336 ↔ `$E6` 5, 366 ↔ 6).
 *   The screen shows columns `$E6` … `$E6` + 16 (the 17th in part, by the fine scroll).
 * - **limits**: `$0520/$0521` left, `$0522/$0523` right; the camera stops scrolling left when `$E6/$E7`
 *   = left (`$B46C-$B47A`, `$BAE8-$BAF6`) and right when = right (`$B4F4-$B502`), so it takes
 *   [left, right] and the screen shows [left, right + 16]. A limit whose high byte has bit 7 set is
 *   never met: no limit (`$DA1D-$DA22`, `$DEF8-$DEFD`: `$80` into both high bytes).
 * - **cam**: the [left, right] the limits allow; `drawn` = [left, right + 17) columns.
 * - **rows**: which map rows (level.ts' 28 tile rows: 0-13 the top strip's blocks 0-6, 14-27 the
 *   bottom strip's blocks 7-13) the world shows, and the nametable row the first of them lands on.
 *
 * The background's CHR: the NMI sets MMC3 R0 = `$E1`, R1 = `$E1` + 2 (`$F5DB` → `$FF7E-$FF8C`), i.e.
 * 1 KB banks `$E1` … `$E1` + 3 at $0000-$0FFF (PPUCTRL `$88|n`, BG at $0000: `$F5EC`). `$E1` is set by
 * `$E7EC` from the table `$E7F4[$CA]` = 00 08 28 20 30 38 40, called by the screen rebuild `$A9FB` (and
 * `$D7BB`): it depends on the world `$CA` only. CA 2 animates it (`$A303-$A327`: while `$05A5` ≠ 0,
 * set on entering the sewer at `$DF36`, `$E1` steps through `$A29D` = 28 70 78 every 8 frames).
 *
 * The palette: the rebuild calls `$E5E9` (`$A9FE`, also `$DBCA`, `$DF8D`, `$A06F`): sprite colours
 * (`$E5CD`), then a branch on `$CA` (`$E5EC-$E612`) to inline lists `JSR $F8CC; <start>; <colours…>;
 * $FF` (`$F8CC`: the bytes after the JSR go to `$3F00 + start` through the `$0300` buffer, `$FB66`).
 */
import { PRG, prgAt } from './level.ts';

const fixed = (a: number) => PRG[0x3c000 + a - 0xc000];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);
const b5 = (a: number) => prgAt(5, a);
const col = (lo: number, hi: number) => ((hi & 0x1f) << 8) | lo;
const hex = (n: number, w = 3) => (n < 0 ? '-' + (-n).toString(16) : n.toString(16).padStart(w, '0'));

/** The colours of an inline `JSR $F8CC` list at `jsr` (the JSR's address): [start, colours]. */
export function inlinePalette(jsr: number): [number, number[]] {
  if (fixed(jsr) !== 0x20 || fixedWord(jsr + 1) !== 0xf8cc) throw new Error(`no JSR $F8CC at $${hex(jsr, 4)}`);
  const out: number[] = [];
  for (let a = jsr + 4; fixed(a) < 0x80; a++) out.push(fixed(a));
  return [fixed(jsr + 3), out];
}

/** The 16 background colours after the lists at `jsrs` (applied in order over `base`). */
function bg(jsrs: number[], base: number[] = Array(16).fill(0x0f)): number[] {
  const p = base.slice();
  for (const j of jsrs) {
    const [s, c] = inlinePalette(j);
    c.forEach((v, i) => s + i < 16 && (p[s + i] = v));
  }
  return p;
}

/** `$E7F4[$CA]`: `$E1`, the first of the four 1 KB background banks. */
export const chrOf = (ca: number) => fixed(0xe7f4 + ca);

/** The background palettes the game sets, by the branch of `$E5E9` that sets them. */
export const PALETTES = {
  street: bg([0xe61a]), // CA 0, `$061D` = 0 (`$E615`)
  streetRoom: bg([0xe630]), // CA 0, `$061D` ≠ 0
  roomA: bg([0xe652]), // CA 1, (`$E6` & $30) = 0 or $30 (`$E646-$E650`)
  roomB: bg([0xe668]), // CA 1, (`$E6` & $30) = $10
  roomC: bg([0xe67e]), // CA 1, (`$E6` & $30) = $20
  sewerDark: bg([0xe70d, 0xe706]), // CA 2, `$06DA` = 0: all $0F, then $3F03 = $00 (`$E6CD-$E70C`)
  sewerLit: bg([0xe6d7]), // CA 2, `$06DA` ≠ 0 (set by `$D5FD-$D5FF`), `$06CB` = 0
  sewerLit2: bg([0xe6ed]), // CA 2, `$06DA` ≠ 0, `$06CB` ≠ 0 (entered at sewer column $3D2: `$DEDA-$DEE6`)
  corridor: bg([0xe694]), // CA 3 (`$E5F6`). `$E6AA` holds a second CA 3 list that nothing calls.
  level2: bg([0xe723]), // CA 4
  level3: bg([0xe740]), // CA 5, `$07E2` ≠ 4
  level3s1: bg([0xe795]), // CA 6
};
const L3 = PALETTES.level3;
/** Level 3 by `$07E2` (the section after `$EC15`'s INC): `$E755-$E784`; 4 loads only `$E786`/`$E78C`. */
const level3ByE2: Record<number, number[]> = {
  1: L3,
  3: bg([0xe75c], L3),
  4: bg([0xe786, 0xe78c], bg([0xe75c], L3)), // over the colours left by section 2 (`$E73E` skips the base list)
  5: L3,
  6: bg([0xe769], L3),
  7: bg([0xe776], L3),
};

export interface PlaceDef {
  level: 1 | 2 | 3;
  group: string;
  name: string;
  /** `$CA` */
  ca: number;
  /** The map pointer [bank, CPU address] (level.ts mapPointer) and its length in columns. */
  map: [number, number];
  mapColumns: number;
  /** The strip bank, `$A4CB[$CA]` or 1 for CA 0 with `$061D`/`$061E` set (`$A4D2-$A4E9`). */
  strips: number;
  /** `$061D` / `$061E` while there. */
  flags?: string;
  /** The camera's column range [left, right] (null: the limits are off, `$80` high bytes). */
  cam: [number, number] | null;
  /** The columns drawn: [first, end). */
  drawn: [number, number];
  /** Where the camera starts (`$E6/$E7` set by the way in). */
  start?: number;
  /** Map rows shown and the nametable row of the first of them. */
  rows: { map: [number, number]; ntRow: number };
  /** `$E1` and the four 1 KB banks at PPU $0000-$0FFF. */
  chr: number[];
  /** The 16 background colours. */
  palette: number[];
  /** What leads there, with the record's address. */
  via: string[];
  note?: string;
}

const MAP_L1 = 0x8006, MAP_L2 = 0x884e, MAP_L3 = 0x8c5a; // bank 4 $8000 words 0-2 (`$AA18-$AA2D`)
const MAP_13 = 0x803e, MAP_2 = 0x880e; // bank 5 $8000 words 5 and $A (`$AA2E` = 00 05 0A 05 00 00 00)
const len = (a: number, b: number) => (b - a) / 2;
const chr4 = (ca: number) => [0, 1, 2, 3].map((i) => chrOf(ca) + i);
const FULL = { map: [0, 28] as [number, number], ntRow: 0 };

export function catalogue(): PlaceDef[] {
  const out: PlaceDef[] = [];
  const w = (a: number) => fixedWord(a);

  // ---- Level 1 ($0526 = 0): the street, in two stretches of one map (bank 4 $8006, 1060 columns).
  // Level start `$E941`: `$CA` = `$EA3D[0]` = 0, `$E6` = `$EA33` word, limits `$C90F` (left $FFFF, right
  // `$EA2D` word). Street B: `$C939-$C9A5` (`$061E` = 1, left/right `$EA39`/`$EA3B` words).
  const level1 = [MAP_L1, MAP_L2];
  const streetVia = (flag: number) => {
    // CA 3 corridor doors back to the street: table 3 (`$97CA`) records whose target has `flag`.
    const v: string[] = [];
    for (let a = 0x97ca; b5(a + 1) !== 0; a += 4)
      if ((b5(a + 3) & 0xe0) === flag) v.push(`corridor ${hex(col(b5(a), b5(a + 1)))} → ${hex(col(b5(a + 2), b5(a + 3)))} (bank 5 $${hex(a, 4)})`);
    return v;
  };
  out.push({
    level: 1, group: 'street', name: 'street A', ca: 0, map: [4, MAP_L1], mapColumns: len(level1[0], level1[1]), strips: 0,
    flags: '$061D = $061E = 0', cam: [-1, w(0xea2d)], drawn: [0, w(0xea2d) + 17], start: w(0xea33), rows: FULL,
    chr: chr4(0), palette: PALETTES.street,
    via: ['level start $E941 ($E6 = $EA33 word)', '$C8BB/$C8C1 (back from a street room, $C789: $E6 = door column − 8)', ...streetVia(0xc0), 'sewer exits /$C0 → $E019-$E02F'],
    note: 'left limit $FFFF ($C90F): column −1 can be shown (it reads the 2 bytes before the map); the level opens with a scripted pan from $E6 = $FFF0',
  });
  out.push({
    level: 1, group: 'street', name: 'street B', ca: 0, map: [4, MAP_L1], mapColumns: len(level1[0], level1[1]), strips: 1,
    flags: '$061E = 1', cam: [w(0xea39), w(0xea3b)], drawn: [w(0xea39), w(0xea3b) + 17], rows: FULL,
    chr: chr4(0), palette: PALETTES.street,
    via: ['$C939/$C93F (from a street room, door index + $14)', ...streetVia(0x40)],
  });

  // ---- Level 1 street rooms ($061D = 1, strips bank 1): 10 rooms, 32 columns apart.
  // Doors: `$C739` 20 words (10 on street A, 10 on street B, `$C5C7-$C623`, Up on a door tile
  // `$05F1` $E0-$E2 at `$B059-$B064`); room k's first column `$C761` word k (`$C63E-$C66A`); limits
  // left = first − 1, right = first + 16 (`$C65E-$C683`); `$E6` = first + 1 (+15 more from street B).
  const doors = Array.from({ length: 20 }, (_, i) => w(0xc739 + i * 2));
  const fromCorridor = new Map<number, string>(); // `$E0AC` 5-byte records: corridor targets /$20
  for (let a = 0xe0ac; a < 0xe0c0; a += 5)
    fromCorridor.set(w(a + 2) + 1, `corridor door → ${hex(w(a))}/20 ($E0AC table at $${hex(a, 4)}; limits $E0C0-$E0E3: [${hex(w(a + 2))}, ${hex(w(a + 2) + 16)}])`);
  for (let k = 0; k < 10; k++) {
    const first = w(0xc761 + k * 2);
    out.push({
      level: 1, group: 'street rooms', name: `room ${k} (${hex(first)})`, ca: 0, map: [4, MAP_L1], mapColumns: len(level1[0], level1[1]), strips: 1,
      flags: '$061D = 1', cam: [first - 1, first + 16], drawn: [first - 1, first + 33], start: first + 1, rows: FULL,
      chr: chr4(0), palette: PALETTES.streetRoom,
      via: [`street A door ${hex(doors[k])}, street B door ${hex(doors[k + 10])} ($C739 words ${k}, ${k + 10})`, ...(fromCorridor.has(first) ? [fromCorridor.get(first)!] : [])],
    });
  }

  // ---- Level 1 corridors (CA 3): the bottom half of bank 5's map $803E, limits off.
  const corridorIn: string[] = [];
  for (let a = 0x95b0; b5(a + 1) !== 0; a += 4)
    corridorIn.push(`${(b5(a + 3) & 0xe0) === 0x40 ? 'street B' : (b5(a + 3) & 0xe0) === 0x20 ? 'street room' : 'street A'} ${hex(col(b5(a + 2), b5(a + 3)))} → ${hex(col(b5(a), b5(a + 1)))} (bank 5 $${hex(a, 4)})`);
  out.push({
    level: 1, group: 'corridors', name: 'corridors', ca: 3, map: [5, MAP_13], mapColumns: len(MAP_13, MAP_2), strips: 2,
    cam: null, drawn: [0, len(MAP_13, MAP_2)], rows: { map: [14, 26], ntRow: 6 },
    chr: chr4(3), palette: PALETTES.corridor,
    via: [...corridorIn.map((s) => 'table 0: ' + s), 'CA 1 room exits /$80 (table 2, $DA50-$DA6B → $DA05)', 'stairs: table 4 ($9914, $DD8C-$DE08)'],
    note: 'limits off ($DA1D-$DA22): the corridor ends are walls, not limits; the camera is set to target − 7 ($DA18) and the rebuild draws from there. Map rows 14-25 at nametable rows 6-17 (nt-vs-map 340/384 at street door $020 → $006).',
  });

  // ---- Level 1 offices (CA 1): one screen each, the top half of the same map. Table 2 (`$9612`,
  // 7-byte records: first column, exit A, exit B, `$07C5`). Entered with `$E6` = first − 1 after the
  // rebuild (verified: rooms $000, $010, $030, $040), left limit = first, the right one left at $80xx:
  // the camera does not move (walking right 400 frames in room $010: `$E6` stays $00F).
  const roomIn = new Map<number, string[]>();
  const add = (c: number, s: string) => roomIn.set(c, [...(roomIn.get(c) ?? []), s]);
  for (let a = 0x97ca; b5(a + 1) !== 0; a += 4)
    if ((b5(a + 3) & 0xe0) === 0xa0) add(col(b5(a + 2), b5(a + 3)), `corridor door ${hex(col(b5(a), b5(a + 1)))} (bank 5 $${hex(a, 4)})`);
  for (let a = 0x9612; a < 0x97c4; a += 7) {
    if ((b5(a + 3) & 0xe0) === 0xa0) add(col(b5(a + 2), b5(a + 3)), `room ${hex(col(b5(a), b5(a + 1)))} exit A (bank 5 $${hex(a, 4)})`);
    if ((b5(a + 5) & 0xe0) === 0xa0) add(col(b5(a + 4), b5(a + 5)), `room ${hex(col(b5(a), b5(a + 1)))} exit B (bank 5 $${hex(a, 4)})`);
  }
  for (let a = 0x9612; a < 0x97c4; a += 7) {
    const first = col(b5(a), b5(a + 1));
    const g = (first - 1) & 0x30;
    out.push({
      level: 1, group: 'offices', name: `office ${hex(first)}`, ca: 1, map: [5, MAP_13], mapColumns: len(MAP_13, MAP_2), strips: 2,
      cam: [first - 1, first - 1], drawn: [first - 1, first + 16], start: first - 1, rows: { map: [0, 14], ntRow: 8 },
      chr: chr4(1), palette: g === 0x10 ? PALETTES.roomB : g === 0x20 ? PALETTES.roomC : PALETTES.roomA,
      via: roomIn.get(first) ?? [],
      note: `$07C5 = ${hex(b5(a + 6), 2)}; exits: A ${hex(col(b5(a + 2), b5(a + 3)))}/${hex(b5(a + 3) & 0xe0, 2)}${b5(a + 5) ? `, B ${hex(col(b5(a + 4), b5(a + 5)))}/${hex(b5(a + 5) & 0xe0, 2)}` : ''}`,
    });
  }

  // ---- Level 1 sewer (CA 2): bank 5's map $880E (strips 3), limits off; entered by Down from street A
  // (`$D23D-$D249` → `$DEA0`), table 6 (`$9BB9`) records whose source has /$C0; inside, the same table's
  // pairs teleport (`$DF96-$E07E`); /$C0 targets lead back to street A (`$E011-$E02F`).
  const sewerIn: string[] = [];
  for (let a = 0x9bb9; b5(a + 1) !== 0x27; a += 4)
    if ((b5(a + 3) & 0xe0) === 0xc0) sewerIn.push(`street A ${hex(col(b5(a + 2), b5(a + 3)))} → ${hex(col(b5(a), b5(a + 1)))} (bank 5 $${hex(a, 4)})`);
  out.push({
    level: 1, group: 'sewer', name: 'sewer', ca: 2, map: [5, MAP_2], mapColumns: len(MAP_2, 0x95b0), strips: 3,
    cam: null, drawn: [0, len(MAP_2, 0x95b0)], rows: { map: [0, 25], ntRow: 0 },
    chr: chr4(2), palette: PALETTES.sewerLit,
    via: sewerIn.map((s) => 'table 6: ' + s),
    note: 'dark until $06DA is set (palette all $0F but $3F03 = $00); CHR animates $28/$70/$78 ($A29D); 44 strip variants (+1) at `$E198` columns once their flag `$04F0[k]` is set ($A80F-$A858). Map rows 0-24 at nametable rows 0-24 (800/800).',
  });

  // ---- Level 2 ($0526 = 1): one street, CA 4.
  out.push({
    level: 2, group: 'street', name: 'level 2', ca: 4, map: [4, MAP_L2], mapColumns: len(MAP_L2, MAP_L3), strips: 0x0a,
    cam: [-1, w(0xea2f)], drawn: [0, w(0xea2f) + 17], start: w(0xea35), rows: FULL, chr: chr4(4), palette: PALETTES.level2,
    via: ['level start $E941 (password "misty")'],
  });

  // ---- Level 3 ($0526 = 2): sections. Start: CA 5, [$FFFF, `$EA31` word], `$E6` = `$EA37` word,
  // `$07E2` = 1 (`$E9F9`). `$EBA0` with Y = `$07E2`: `$E6` = `$EC24` word Y (unless `$053B`), left =
  // that − 2 (`SBC #1` with carry clear, `$EC01-$EC06`), right = `$EC32` word Y, `$CA` = 6 for Y = 1
  // (`$EBB7-$EBCA`), else 5; then `$07E2` += 1.
  out.push({
    level: 3, group: 'sections', name: 'section 0', ca: 5, map: [4, MAP_L3], mapColumns: 850, strips: 0x0b,
    cam: [-1, w(0xea31)], drawn: [0, w(0xea31) + 17], start: w(0xea37), rows: FULL, chr: chr4(5), palette: level3ByE2[1],
    via: ['level start $E941 (password "bird")', 'warp $F5A4 col 0EC → $E6 04C, $07E2 = 0 → limits [004, 091] ($F55D-$F5A1)'],
  });
  for (let y = 1; y <= 6; y++) {
    const s = w(0xec24 + y * 2), r = w(0xec32 + y * 2), ca = y === 1 ? 6 : 5;
    out.push({
      level: 3, group: 'sections', name: `section ${y}`, ca, map: [4, MAP_L3], mapColumns: 850, strips: prgAt(0x1d, 0xa4cb + ca),
      cam: [s - 2, r], drawn: [s - 2, r + 17], start: s, rows: FULL, chr: chr4(ca),
      palette: ca === 6 ? PALETTES.level3s1 : level3ByE2[y + 1],
      via: [`$EBA0 with $07E2 = ${y} ($EC24/$EC32 words ${y})`, ...(y === 2 ? ['warp $F5A4 col 10F → $E6 0E8'] : y === 5 ? ['warp $F5A4 col 13A → $E6 21A'] : [])],
      note: y === 3 ? 'palette: only $3F06 and $3F0D-$3F0F are set ($E739 skips the base list for $07E2 = 4); the rest is what section 2 left' : undefined,
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h2 = (n: number) => n.toString(16).padStart(2, '0');
  for (const p of catalogue())
    console.log(
      `L${p.level} ${p.group.padEnd(12)} ${p.name.padEnd(18)} CA${p.ca} map ${p.map[0]}:${hex(p.map[1], 4)} strips ${hex(p.strips, 2)} ` +
        `cam ${p.cam ? `[${hex(p.cam[0])}, ${hex(p.cam[1])}]` : 'free'} drawn [${hex(p.drawn[0])}, ${hex(p.drawn[1])}) rows ${p.rows.map.join('-')}@nt${p.rows.ntRow} ` +
        `chr ${p.chr.map(h2).join(' ')} pal ${p.palette.map(h2).join('')} via ${p.via.length}`,
    );
}
