/**
 * The objects the levels send (STATUS §8), read the way the spawner reads them. The objects live
 * in 9 slots of 21 bytes from `$0326` (`+0` the item it carries | flags, `+1` the kind | $80 = on,
 * `+2/+3` y, `+4/+5` x); the hero is not one of them. The spawner `$867F` (PRG bank $10000 at
 * $8000) puts an entry's 4 bytes (`$77-$7A`) into the first free slot:
 *   byte 0  bits 0-2: the item the object leaves when it falls (1-4, src/items.ts; `$8700`);
 *           bit 7 with `$023F` bit 7 clear: the entry is passed by (`$8391`)
 *   byte 1  the kind
 *   byte 2  flags: bit 2 the side it comes from (0: left, at the camera - $38; 1: right, at the
 *           camera + 256 + $38, `$869E`-`$86C6`), bit 4 the lane (1: y = `$02CC`, 0: `$02CD`,
 *           `$86CC`), bit 5 a place of its own (`$886C`); bits 6-7 the group the spawner counts
 *           (`$8621`)
 *   byte 3  how many: the entry is taken again until that many are out (`$7D`, `$83CB`)
 * Two kinds of lists feed it:
 * - **The script**: `$8BF1` + 2 × level points at a list of words, the hero's x (`$02A7:$02A6`)
 *   that lets entry k come; `$8D31` + 2 × level at the entries, 4 bytes each. `$7B` is the next
 *   one: when the hero's x passes it (`$834B`; on the train and from entry $20 of level 7 on, going
 *   left, when it is below it, `$835E`), `$7C` = k and the entry is sent (`$8386`). A list ends
 *   where the next level's begins (level 7's at `$8D31`); `$89DA` sets `$7B` = $FF at the boss.
 * - **Two streams** that go on as long as their timers `$80`, `$81` run out (`$8460`, `$8485`):
 *   the 8 entries at `$8FA3` (`$82`) and at `$8FC3` (`$83`), round and round (`$84B6`, `$8515`).
 *   src/experiments/spawns.ts: the run's 303 objects are 112 of the script, 118 of the first
 *   stream and 73 of the second, each the entry decoded here.
 *   node --experimental-strip-types --no-warnings src/objects.ts [level]
 */
import { prg } from './level.ts';

/** PRG offset of a CPU address in the bank at $8000 the spawner runs in (PRG $10000). */
const bank = (cpu: number) => 0x10000 + cpu - 0x8000;
const word = (cpu: number) => prg[bank(cpu)] | (prg[bank(cpu) + 1] << 8);

export interface Entry {
  /** The entry's number in its list and its PRG offset. */
  n: number;
  at: number;
  bytes: number[];
  kind: number;
  /** The item it leaves (1-4) or 0. */
  item: number;
  side: 'left' | 'right';
  lane: 'upper' | 'lower';
  own: boolean;
  count: number;
}

const entry = (n: number, cpu: number): Entry => {
  const b = [0, 1, 2, 3].map((i) => prg[bank(cpu) + i]);
  return {
    n, at: bank(cpu), bytes: b, kind: b[1], item: b[0] & 7,
    side: b[2] & 0x04 ? 'right' : 'left', lane: b[2] & 0x10 ? 'upper' : 'lower', own: (b[2] & 0x20) !== 0, count: b[3],
  };
};

/** The script of a level ($02C0 0-6): the hero's x each entry waits for, and the entry. */
export function scriptOf(level: number): (Entry & { wait: number; leftwards: boolean })[] {
  const lists = [...Array(7).keys()].map((l) => word(0x8bf1 + 2 * l));
  const start = lists[level];
  const end = Math.min(...[...lists, 0x8d31].filter((a) => a > start));
  const base = word(0x8d31 + 2 * level);
  const out = [];
  for (let k = 0; start + 2 * k < end; k++) {
    out.push({ ...entry(k, base + 4 * k), wait: word(start + 2 * k), leftwards: level === 4 || (level === 6 && k >= 0x20) });
  }
  return out;
}

/** The two streams' 8 entries each. */
export const STREAMS = [0x8fa3, 0x8fc3].map((t) => [...Array(8).keys()].map((k) => entry(k, t + 4 * k)));

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
  const show = (e: Entry) => `[${e.bytes.map(h).join(' ')}] kind ${h(e.kind)} ×${e.count} from the ${e.side}, ${e.lane} lane${e.own ? ', own place' : ''}${e.item ? `, leaves item ${e.item}` : ''}`;
  const levels = process.argv[2] ? [Number(process.argv[2])] : [...Array(7).keys()];
  for (const l of levels) {
    console.log(`level ${l + 1} ($02C0 = ${l}):`);
    for (const e of scriptOf(l)) console.log(`  #${e.n} hero x ${e.leftwards ? '<' : '>'} ${e.wait}: ${show(e)}`);
  }
  STREAMS.forEach((s, i) => {
    console.log(`stream ${i + 1}:`);
    for (const e of s) console.log(`  #${e.n} ${show(e)}`);
  });
}
