/**
 * An area's enemy data (STATUS §9), read as the game's `$C144` reads it from `($E9),Y`:
 *   - `$FF` ends the list;
 *   - byte 0's low nibble `$F`: a page select, 2 bytes — byte 1 & `$3F` is the page;
 *   - byte 0's low nibble `$E`: an area pointer, 3 bytes — byte 1 the area byte a pipe or vine here
 *     leads to (`$0750`), byte 2 bits 5-7 the world it is for (taken only if it is `$075F`) and
 *     bits 0-4 the page it enters at (`$0751`), at `$C231`;
 *   - else an enemy, 2 bytes: byte 0 high nibble its x (16 px a step) within the page, low nibble its
 *     row (16 px, from y 0 — the game's `$CF = byte 0 << 4`); byte 1 bit 6 "only on the second
 *     quest" (`$06CC`, `$C1E8`), bits 0-5 its kind (`$16,X`).
 * Byte 1 bit 7 of any entry moves to the next page first (`$C17B`).
 *   node --experimental-strip-types --no-warnings src/enemies.ts [area hex …]
 */
import { AREAS, cpu, enemyData } from './level.ts';

export interface Enemy {
  kind: 'enemy';
  page: number;
  /** x in the area, px. */
  x: number;
  /** y of its top on screen, px. */
  y: number;
  type: number;
  hard: boolean;
  at: number;
}
export interface Pointer {
  kind: 'pointer';
  page: number;
  x: number;
  to: number;
  world: number;
  toPage: number;
  at: number;
}
export type Entry = Enemy | Pointer;

export function enemies(area: number): Entry[] {
  const out: Entry[] = [];
  let a = enemyData(area);
  let page = 0;
  for (let guard = 0; guard < 256; guard++) {
    const b0 = cpu(a);
    if (b0 === 0xff) break;
    const b1 = cpu(a + 1);
    if (b1 & 0x80 && (b0 & 15) !== 15) page++;
    if ((b0 & 15) === 15) {
      page = b1 & 0x3f;
      a += 2;
    } else if ((b0 & 15) === 14) {
      const b2 = cpu(a + 2);
      out.push({ kind: 'pointer', page, x: page * 256 + (b0 >> 4) * 16, to: b1 & 0x7f, world: b2 >> 5, toPage: b2 & 31, at: a });
      a += 3;
    } else {
      out.push({ kind: 'enemy', page, x: page * 256 + (b0 >> 4) * 16, y: (b0 & 15) * 16, type: b1 & 0x3f, hard: !!(b1 & 0x40), at: a });
      a += 2;
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const wanted = process.argv.slice(2).map((h) => parseInt(h, 16));
  for (const area of wanted.length ? wanted : AREAS) {
    const list = enemies(area);
    const ptrs = list.filter((e): e is Pointer => e.kind === 'pointer');
    console.log(
      `area $${area.toString(16)} (data $${enemyData(area).toString(16)}): ${list.length - ptrs.length} enemies; pointers ${ptrs
        .map((p) => `[page ${p.page} → $${p.to.toString(16)} p${p.toPage} w${p.world + 1}]`)
        .join(' ')}`,
    );
  }
}
