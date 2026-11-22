/**
 * What the zones place (STATUS §7): each zone's spawn list in PRG bank 4, read by `$8000-$8186`.
 *
 * `$8000` sets six pointers from tables indexed by the zone `$31`: `$72/$73` ← `$81B1/$81C0` (x low),
 * `$74/$75` ← `$8193/$81A2` (x high: the screen across the zone's grid), `$76/$77` ← `$81ED/$81FC`
 * (y low, 0-239), `$78/$79` ← `$81CF/$81DE` (y high: the grid row, compared with the camera's row
 * `$FB`), `$7A/$7B` ← `$820B/$821A` (the kind), `$7C/$7D` ← `$8229/$8238` (per grid row: which way
 * the list is walked). Entry Y is (`$72`),Y … (`$7A`),Y.
 *
 * `$80FA-$818F`: an entry not in a slot already (`$0590,X` holds the entry each slot came from) takes
 * a free slot of 6-15 (kind `$53` always slot 2), its x/y to `$04F0/$0500/$0510/$0520`, and the kind's
 * record at bank 4's `$9028 + 4 × kind`: the slot's flags `$0400` (bit 6 to `$04D0`), its handler
 * `$04E0`, its picture `$0420`, `$0570`.
 *   node --experimental-strip-types --no-warnings src/objects.ts [zone name …]
 */
import { banked, zone, ZONES, ZONE_NAMES } from './level.ts';

const B4 = 4;
const ptr = (lo: number, hi: number, z: number) => banked(B4, lo + z) | (banked(B4, hi + z) << 8);

export interface Spawn {
  /** The entry's index in the zone's list (`$0590`). */
  i: number;
  kind: number;
  /** World x and y on the zone's grid (screen × 256 + x, row × 240 + y). */
  x: number;
  y: number;
  /** The kind's record: flags, handler, picture, `$0570`. */
  flags: number;
  handler: number;
  picture: number;
  extra: number;
}

/** The kind's record at bank 4's `$9028 + 4 kind`. */
export const kindRecord = (kind: number) => [0, 1, 2, 3].map((k) => banked(B4, 0x9028 + 4 * kind + k));

export function spawns(z: number): Spawn[] {
  const xl = ptr(0x81b1, 0x81c0, z);
  const xh = ptr(0x8193, 0x81a2, z);
  const yl = ptr(0x81ed, 0x81fc, z);
  const yh = ptr(0x81cf, 0x81de, z);
  const kd = ptr(0x820b, 0x821a, z);
  // The list's length: each zone's lists lie one after another, x high, x low, y high, y low,
  // kind, so the x-low list starts where the x-high one ends.
  const n = xl - xh;
  const out: Spawn[] = [];
  for (let i = 0; i < n; i++) {
    const kind = banked(B4, kd + i);
    if (banked(B4, xh + i) === 0xff) continue; // the list's end mark: $FF in every list
    const [flags, handler, picture, extra] = kindRecord(kind);
    out.push({ i, kind, x: banked(B4, xh + i) * 256 + banked(B4, xl + i), y: banked(B4, yh + i) * 240 + banked(B4, yl + i), flags, handler, picture, extra });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  for (let z = 0; z < ZONES; z++) {
    if (want.size && !want.has(ZONE_NAMES[z])) continue;
    const zn = zone(z);
    const list = spawns(z);
    console.log(`zone ${zn.name}: ${list.length} entries`);
    for (const s of list) console.log(`  #${h(s.i)} kind $${h(s.kind)} at ${s.x},${s.y}  record ${h(s.flags)} ${h(s.handler)} ${h(s.picture)} ${h(s.extra)}`);
  }
}
