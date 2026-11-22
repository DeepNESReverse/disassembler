/**
 * What the levels place (STATUS §7): each level's object list in PRG bank 6, read by the spawner
 * `$AEFE-$AFBD`.
 *
 * `$AE20` sets five pointers from tables indexed by the level `$F6`: `$60/$61` from `$B050/$B059` (x
 * high: the room column across the grid), `$62/$63` from `$B062/$B06B` (x low), `$64/$65` from
 * `$B074/$B07D` (per room row, the first entry of that row), `$66/$67` from `$B086/$B08F` (y in the
 * room row, 0-239), `$68/$69` from `$B098/$B0A1` (the kind). A row's entries are sorted by x; the
 * spawner walks them as the camera's x moves (`$AEFE-$AF28`, the window `$4C`-`$4D`).
 *
 * `$AF2B-$AFBD`: an entry whose bit in `$0120` (byte Y / 8, bit `$B048 + (Y & 7)`) is clear and that
 * no slot holds already (`$07F0,X` the entry a slot came from) takes a free slot (`$F7BE`), its x to
 * `$0730/$0720`, its y to `$0740` and `$0640`, and the kind's record at bank 6's `$BE16 + 4 kind`: the
 * flags (high nibble to `$0700` and `$0600`, low to `$06B0`), the picture `$0620`, the handler
 * `$0710`, `$07D0`.
 *   node --experimental-strip-types --no-warnings src/objects.ts [level …]
 */
import { banked, level, LEVELS, LEVEL_NAMES } from './level.ts';

const B6 = 6;
const ptr = (lo: number, hi: number, l: number) => banked(B6, lo + l) | (banked(B6, hi + l) << 8);

export interface Spawn {
  /** The entry's index in the level's list (`$07F0`). */
  i: number;
  kind: number;
  /** The room row the entry belongs to. */
  row: number;
  /** World x and y on the level's grid (room column * 256 + x, row * 240 + y). */
  x: number;
  y: number;
  /** The kind's record: flags, picture, handler, `$07D0`. */
  flags: number;
  picture: number;
  handler: number;
  extra: number;
}

/** The kind's record at bank 6's `$BE16 + 4 kind`. */
export const kindRecord = (kind: number) => [0, 1, 2, 3].map((k) => banked(B6, 0xbe16 + 4 * kind + k));

/** The first entry of each room row. */
export const rowStarts = (l: number) => Array.from({ length: level(l).rows }, (_, r) => banked(B6, ptr(0xb074, 0xb07d, l) + r));

export function spawns(l: number): Spawn[] {
  const xh = ptr(0xb050, 0xb059, l);
  const xl = ptr(0xb062, 0xb06b, l);
  const ys = ptr(0xb086, 0xb08f, l);
  const kd = ptr(0xb098, 0xb0a1, l);
  // Each level's lists lie one after another: x high, x low, y, rows, kind (the x-low list starts
  // where the x-high one ends).
  const n = xl - xh;
  const firsts = rowStarts(l);
  const out: Spawn[] = [];
  for (let i = 0; i < n; i++) {
    let row = 0;
    firsts.forEach((f, r) => {
      if (f <= i) row = r;
    });
    if (banked(B6, xh + i) === 0xff) continue; // a row's end mark: $FF in every list
    const kind = banked(B6, kd + i);
    const [flags, picture, handler, extra] = kindRecord(kind);
    out.push({ i, kind, row, x: banked(B6, xh + i) * 256 + banked(B6, xl + i), y: row * 240 + banked(B6, ys + i), flags, picture, handler, extra });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2).map(Number));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  for (let l = 0; l < LEVELS; l++) {
    if (want.size && !want.has(l)) continue;
    const list = spawns(l);
    console.log(`level ${l} ${LEVEL_NAMES[l]}: ${list.length} entries, rows start at ${rowStarts(l).join(' ')}`);
    for (const s of list) console.log(`  #${h(s.i)} kind $${h(s.kind)} row ${s.row} at ${s.x},${s.y}  record ${h(s.flags)} ${h(s.picture)} ${h(s.handler)} ${h(s.extra)}`);
  }
}
