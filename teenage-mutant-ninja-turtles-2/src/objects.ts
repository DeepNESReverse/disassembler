/**
 * The objects a scene places (STATUS §8), read the way its script runner `$A8D1`-`$A9D3` (PRG bank
 * $12000 at $A000) reads them. The objects live in 18 slots, one byte each in arrays of $12: `$0424`
 * the kind (0: free), `$0412` its step, `$047E` x on the screen, `$04A2` the y of its feet, `$046C`
 * the y it is drawn at, `$0400` its picture; slots 0-1 are the players, 4-17 the objects (the loop
 * `$F0CB`, the kind's handler from `$F129` + 2 × kind, `$F229` for kinds of $80 and up).
 *
 * `$A9D4` + 2 × scene → the scene's list of words, each the address of a 7-byte entry; `$7E` is the
 * next. An entry is taken once the camera `$B4:$B1` is on its screen at or past its pixel:
 *   byte 0  bits 0-4 the screen; bit 5: any free slot from 4 (else an odd slot 7-15 with the one
 *           after it free too: a pair); bit 6 counts it (`$8B`, `$05FA`); bit 7: the list ends here
 *   byte 1  the pixel
 *   byte 2  bits 0-3 to `$05C2` (the colours); bits 4-5: a generator (to `$05F9`, below); bit 6 a
 *           condition (`$F527`); bit 7 (`$070C`, `$05FB`)
 *   byte 3  a plain object: bits 0-1 to `$0556` (the side it faces), bit 2 to `$DE`, bit 3 to `$0712`;
 *           a generator: bits 4-7 how many it sends (`$05B0`)
 *   byte 4  the kind; a generator's is $23 and this byte the kind it sends (`$05D4`)
 *   byte 5  x on the screen, byte 6 the y of the feet
 * The highway on a skateboard (scene 7) has its own list (`$A89D`): `$AFCE` + 2 × `$7E` → 5-byte
 * entries, bytes 2-6 above (no screen, no pixel), taken on a timer (`$F355`), `$A8C8` + `$7E` the
 * part of the ride (3: no more).
 * A generator (kind $23, handler `$803A` in bank $14000) sends its kind into a free slot
 * (`$812C`: `$0424` ← `$05D4`), from the side `$05F9` says (`$8141`-`$815D`: x from `$819E`).
 *   node --experimental-strip-types --no-warnings src/objects.ts [scene]
 */
import { prg } from './level.ts';

/** PRG offset of a CPU address in the bank at $A000 the script runner reads (PRG $12000). */
const at = (cpu: number) => 0x12000 + cpu - 0xa000;
const word = (cpu: number) => prg[at(cpu)] | (prg[at(cpu) + 1] << 8);

export const GENERATOR = 0x23;

export interface Entry {
  /** The entry's number in the scene's list (`$7E`) and its PRG offset. */
  n: number;
  prg: number;
  bytes: number[];
  /** The camera it waits for (screen × 256 + pixel); null on the skateboard (a timer). */
  camera: number | null;
  /** The kind placed: the generator ($23) or the object. */
  kind: number;
  /** A generator's: the kind it sends and how many. */
  sends: number | null;
  count: number;
  /** x on the screen and the feet's y. */
  x: number;
  y: number;
  anySlot: boolean;
}

export const SKATEBOARD = 7;

export function scriptOf(scene: number): Entry[] {
  const out: Entry[] = [];
  if (scene === SKATEBOARD) {
    for (let n = 0; prg[at(0xa8c8) + n] !== 3; n++) {
      const p = word(0xafce + 2 * n);
      const b = [0, 0, ...prg.subarray(at(p), at(p) + 5)];
      const gen = (b[2] & 0x30) !== 0;
      out.push({ n, prg: at(p), bytes: b.slice(2), camera: null, kind: gen ? GENERATOR : b[4], sends: gen ? b[4] : null, count: gen ? b[3] >> 4 : 1, x: b[5], y: b[6], anySlot: false });
    }
    return out;
  }
  const list = word(0xa9d4 + 2 * scene);
  for (let n = 0; n < 200; n++) {
    const p = word(list + 2 * n);
    if (p < 0xa000 || p >= 0xc000) break;
    const bytes = [...prg.subarray(at(p), at(p) + 7)];
    if (bytes[0] & 0x80) break;
    const gen = (bytes[2] & 0x30) !== 0;
    out.push({
      n,
      prg: at(p),
      bytes,
      camera: (bytes[0] & 0x1f) * 256 + bytes[1],
      kind: gen ? GENERATOR : bytes[4],
      sends: gen ? bytes[4] : null,
      count: gen ? bytes[3] >> 4 : 1,
      x: bytes[5],
      y: bytes[6],
      anySlot: (bytes[0] & 0x20) !== 0,
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
  const wanted = process.argv[2] ? [Number(process.argv[2])] : [...Array(12).keys()];
  for (const s of wanted) {
    const list = scriptOf(s);
    console.log(`scene ${s}: ${list.length} entries (list $${h(word(0xa9d4 + 2 * s), 4)})`);
    for (const e of list)
      console.log(`  ${e.n}: @${e.camera ?? 'timer'} ${e.sends !== null ? `generator: ${e.count} × kind ${h(e.sends)}` : `kind ${h(e.kind)}`} at ${e.x},${e.y}  [${e.bytes.map((b) => h(b)).join(' ')}]`);
  }
}
