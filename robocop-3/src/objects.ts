/**
 * The objects a map places (STATUS §8), read the way the spawner `$DF45`-`$E09A` reads them: the
 * list at the header's `$800C/$800F` (→ `$0C/$0D`, src/level.ts), 4 bytes an entry, looked at one
 * entry a frame.
 *   byte 0  the hero's x / 8 (low byte) it waits for: `$0649`, which `$DAEB` leaves the hero's
 *           `$84:$77` >> 3 (a loop over slots 3…0, the hero last); the entry is taken on the frame
 *           they are equal (`$DF53`). $FF ends the list (`$DF4F`).
 *   byte 1  the kind (→ `$B8,X`). Bit 7 set: not an object — $FF sets the background CHR `$2C-$2E`
 *           to byte 2 (`$DF5D`), any other copies the palette `$FC4D + 16 × byte 2` to `$0665`
 *           (`$DF6A`).
 *   byte 2  y - $40 (→ `$91,X`, the slot's top y on the screen as the hero's `$91`).
 *   byte 3  x from the hero's, signed, in 2 px: the slot's x is the hero's + $8E + 2 × byte 3
 *           (level 4, going left: - $84 + 2 × byte 3, `$E02C`).
 * The slot: kinds below $21 the first free of 3, 2, 1 (`$50,X` = 0; none free, the entry is passed
 * by), $24 slot 10, $21-$27 slot 11, $28 and up slot 12 (`$DFE5`-`$E009`). Slot 0 is the hero.
 *
 * The hero's x / 8 is a byte, so the list's waits wrap every 2 048 px: a wait is the first x / 8
 * past the last one's (going right; going left the first before it) with that low byte, from the
 * hero's start x (the header's `$805A/$805D`). The first entries' 0 are taken at the load, while
 * `$0649` is still 0. A wait outside the map can never come: the list ends there (the side areas'
 * and level 5's lists have no $FF; the next bytes are the map's).
 *   objectsOf(level, entry) → entries;  node --experimental-strip-types --no-warnings src/objects.ts [level entry]
 */
import { prg, mapData, type MapData } from './level.ts';

export interface Placed {
  /** The entry's PRG offset. */
  at: number;
  bytes: number[];
  /** The hero's x / 8 it waits for, unwrapped. */
  wait: number;
  /** The kind (byte 1), or -1 for a CHR switch, -2 for a palette (byte 2 their argument). */
  kind: number;
  arg: number;
  /** The slot's x in the area when the hero's x is wait × 8 (it is up to 7 px more), and its top y on the screen. */
  x: number;
  y: number;
}

const LEFT = (d: MapData) => d.level === 4;

export function objectsOf(level: number, entry = 0): Placed[] {
  const d = mapData(level, entry);
  const bank = level - 1;
  const off = (cpu: number) => bank * 0x4000 + (cpu - 0x8000);
  const heroX = prg[off(0x805a + entry)] | (prg[off(0x805d + entry)] << 8);
  const start = heroX >> 3;
  const end = d.width * 32;
  let last = start;
  const out: Placed[] = [];
  for (let o = off(d.objects); out.length < 500; o += 4) {
    const b = [...prg.subarray(o, o + 4)];
    if (b[0] === 0xff) break;
    let wait = (last & ~0xff) | b[0];
    // The first entries' 0 is the load's: `$0649` is 0 until `$DAEB` first runs.
    if (b[0] === 0 && last === start && out.every((p) => p.bytes[0] === 0)) wait = start;
    else if (!LEFT(d) && wait < last) wait += 0x100;
    else if (LEFT(d) && wait > last) wait -= 0x100;
    // A wait the hero cannot reach ends the list (the side areas' and level 5's have no $FF).
    if (wait < 0 || wait >= end) break;
    last = wait;
    const kind = b[1] < 0x80 ? b[1] : b[1] === 0xff ? -1 : -2;
    const dx = ((b[3] << 24) >> 24) * 2;
    out.push({ at: o, bytes: b, wait, kind, arg: b[2], x: wait * 8 + (LEFT(d) ? -0x84 : 0x8e) + dx, y: b[2] + 0x40 });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
  const args = process.argv.slice(2).map(Number);
  const maps = args.length ? [[args[0], args[1] ?? 0]] : [[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [3, 0], [4, 0], [4, 1], [5, 0]];
  for (const [level, entry] of maps) {
    const list = objectsOf(level, entry);
    const kinds = new Map<number, number>();
    for (const p of list) if (p.kind >= 0) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
    console.log(`level ${level} entry ${entry}: ${list.length} entries at PRG ${h(list[0]?.at ?? 0, 5)}; kinds ${[...kinds].sort((a, b) => a[0] - b[0]).map(([k, n]) => `$${h(k)}×${n}`).join(' ')}`);
    for (const p of list) if (p.kind < 0) console.log(`   ${p.kind === -1 ? 'CHR' : 'palette'} ${h(p.arg)} at hero x ${h(p.wait * 8, 4)}`);
  }
}
