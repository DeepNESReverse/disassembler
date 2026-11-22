/**
 * What the stages place (STATUS §7): each area's object list, five arrays of PRG bank 4 whose
 * addresses `$8000-$8032` load per area `$31` into `$72-$7B` (`$81F3 …`, seven areas): `$74` the
 * screen column, `$72` the x within it, `$78` the screen row, `$76` the y within it, `$7A` the kind.
 * The list is in order of x; the arrays lie one after another, so an area's count is `$72 − $74`.
 *
 * The spawner (`$8090-$8191`, bank 4) keeps a window of entries `$70`-`$71` around the camera and,
 * for each entry coming into it (`$80DA`: on the camera's screen column, and within 0-255 of `$FC`),
 * unless its bit in `$0340` + entry / 8 is set (`$80FC-$8110`: taken or killed for good) or a slot
 * already holds it, takes a free slot 15 … 5 (`$04D0,X` bit 7 clear) and writes the entry to
 * `$0590,X`, the place to `$04F0/$0500/$0510/$0520,X`, and from kind `k`'s four bytes at `$8AB3 + 4 k`
 * `$0400,X` (flags), `$04E0,X`, `$0420,X` (the handler: the object's type) and `$0570,X`, and
 * `$8C57 + 4 k` → `$05A0,X`.
 */
import { banked } from './level.ts';

export interface Spawn {
  /** The entry's index in the area's list (`$0590,X`). */
  entry: number;
  kind: number;
  /** The world place, px: x = column × 256 + x, y = row × 240 + y. */
  x: number;
  y: number;
  /** The handler the kind gives (`$0420,X`). */
  type: number;
  flags: number;
}

const ptr = (lo: number, hi: number, area: number) => banked(4, lo + area) | (banked(4, hi + area) << 8);

/** The five arrays of area `a`. */
export function listOf(a: number) {
  return {
    xhi: ptr(0x81f3, 0x81fa, a),
    xlo: ptr(0x8201, 0x8208, a),
    yhi: ptr(0x820f, 0x8216, a),
    ylo: ptr(0x821d, 0x8224, a),
    kind: ptr(0x822b, 0x8232, a),
  };
}

/** Kind `k`'s four bytes (`$8AB3 + 4 k`): flags `$0400`, `$04E0`, the type `$0420`, `$0570`. */
export const kindBytes = (k: number) => [0, 1, 2, 3].map((i) => banked(4, 0x8ab3 + 4 * k + i));

export function spawns(a: number): Spawn[] {
  const l = listOf(a);
  const n = l.xlo - l.xhi;
  const out: Spawn[] = [];
  for (let i = 0; i < n; i++) {
    const kind = banked(4, l.kind + i);
    const kb = kindBytes(kind);
    out.push({
      entry: i,
      kind,
      x: banked(4, l.xhi + i) * 256 + banked(4, l.xlo + i),
      y: banked(4, l.yhi + i) * 240 + banked(4, l.ylo + i),
      type: kb[2],
      flags: kb[0],
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let a = 0; a < 7; a++) {
    const s = spawns(a);
    const kinds = new Map<number, number>();
    for (const e of s) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
    console.log(
      `area ${a}: ${s.length} entries; kinds ${[...kinds]
        .sort((p, q) => p[0] - q[0])
        .map(([k, c]) => `${k.toString(16)}(t${kindBytes(k)[2].toString(16)})×${c}`)
        .join(' ')}`,
    );
  }
}
