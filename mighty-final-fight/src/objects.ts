/**
 * The spawn lists (STATUS §6): the spawner at `$80E4` (bank 8 at `$8000`, PRG `$10000`) puts entry Y of
 * the part's list into a free enemy slot (X = `$0D` down to 3) when the camera reaches the entry's x
 * (`$80C2`: x − the camera's `$FC/$2D` has no high byte). The list is five arrays of N bytes in bank 8,
 * their addresses in `$74` (x high), `$72` (x low), `$78` (y high), `$76` (y low) and `$7A` (the kind),
 * laid one after the other (N = `$72` − `$74`). The kind k picks two 4-byte records: `$8442 + 4k` →
 * `$0560/$0320/$0580/$0440` and `$85E6 + 4k` → `$0490/$04A0`, `$04F0`, `$05B0` (`$8125`-`$8172`).
 * The entry's index is kept in `$0480 + slot` (`$8106`).
 *
 * The pointers are set per part; `listPointers` reads them off the run (the frame each part's list is
 * in place, `LIST_FRAMES`) — `src/experiments/list-pointers.ts` shows where the game takes them from.
 */
import { PRG } from './level.ts';

/** A CPU address in bank 8 (`$8000-$9FFF`) as a byte. */
export const bank8 = (a: number) => PRG[0x10000 + (a - 0x8000)];

export interface Entry {
  index: number;
  x: number;
  y: number;
  kind: number;
}

export interface List {
  part: number;
  /** The address of the x-high array (`$74:$75`). */
  at: number;
  entries: Entry[];
}

export function decodeList(part: number, ptr: { xh: number; xl: number; yh: number; yl: number; kind: number }): List {
  const n = ptr.xl - ptr.xh;
  const entries: Entry[] = [];
  for (let i = 0; i < n; i++) {
    entries.push({
      index: i,
      x: bank8(ptr.xl + i) | (bank8(ptr.xh + i) << 8),
      y: bank8(ptr.yl + i) | (bank8(ptr.yh + i) << 8),
      kind: bank8(ptr.kind + i),
    });
  }
  return { part, at: ptr.xh, entries };
}

/** The kind's two records (`$8442 + 4k`, `$85E6 + 4k`). */
export function kindRecord(k: number) {
  const a = [...Array(4)].map((_, i) => bank8(0x8442 + 4 * k + i));
  const b = [...Array(4)].map((_, i) => bank8(0x85e6 + 4 * k + i));
  return { cell560: a[0], anim: a[1], cell580: a[2], cell440: a[3], energy: b[0], cell4f0: b[1], cell5b0: b[2], b3: b[3] };
}
