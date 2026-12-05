/**
 * The city's connections from the cartridge: for every area id ($0080, 0-69) its exit list, read
 * as the exit scan at $8E80 (PRG 18E80) reads it — pointer lo $D64F,Y / hi $D695,Y (PRG 1D64F/1D695),
 * the list in PRG bank $1A000 at $A000 (the bank the scan ran with at frame 4162, BBFC = PRG 1BBFC).
 * Record = 4 bytes [from col, to col, target area (bit 7: a door that remembers the street,
 * $8F3A/$8F53), arrival col] — the hero's column $6A (x/8, even) in [from, to] and Up/Down pressed
 * takes him to the target area with hero x = arrival col * 8 ($8FB3-$8FDD). A 0 ends the list.
 * Sewers (kind 1) use 5-byte records [from, to, hero y, target (bit 7: special, $C809), arrival col] ($91FC).
 * Also prints per area: kind/pages ($D609), $D6DB ($C0), the name (message $FC5D,Y → $FDA4 → CHR) and
 * the city-map marker ($A1A6).
 *   node --experimental-strip-types --no-warnings src/experiments/area-exits.ts
 */
import { romFile } from '../rom.ts';

const file = romFile();
const prg = file.subarray(16, 16 + 0x20000);
const chr = file.subarray(16 + 0x20000);
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');

/** Message n of the table at $FDA4 (PRG 1FDA4), its text read from CHR as $F9EE/$FB8C read it (bank base 7 → CHR $1C000 + ptr&$3FFF). */
export function message(n: number): string {
  const p = prg[0x1fda4 + 2 * n] | (prg[0x1fda5 + 2 * n] << 8);
  if (!p) return '';
  let o = 0x1c000 + (p & 0x3fff);
  let s = '';
  for (; chr[o]; o++) s += chr[o] & 0x80 ? (s ? ' / ' : '') : String.fromCharCode(chr[o]);
  return s;
}
export const areaName = (a: number): string => {
  const m = prg[0x1fc5d + a];
  return m ? message(m).replace(/^YOU ARE (ON|IN THE) /, '').replace(/\.$/, '').replace(' / ', ' ') : '';
};

/** Kind (high nibble of $D609,Y; $D007 → $03): 0 interior, 1 sewer, 2 street/avenue, 3 area 00, 4 area 01, 5 menu (07), 6 city map (08), 7 area 44. */
export const kind = (a: number) => prg[0x1d609 + a] >> 4;
/** Pages ($D351: $12 = $D609 & $0F): camera x runs 0..$12*256-1 ($CDFA), the area is ($12+1)*256 px wide. */
export const pages = (a: number) => prg[0x1d609 + a] & 15;
/** The map marker ($A150, table $A1A6 in PRG 12000 mapped at $A000): [x, y], $FF = from the hero's x/8 ($0640:$0620). */
export const marker = (a: number) => [prg[0x121a6 + 2 * a], prg[0x121a7 + 2 * a]];

export interface Exit { from: number; to: number; y?: number; target: number; door: boolean; special?: number; at: number }
/** The exit list: streets/interiors 4-byte records ($8E80), sewers 5-byte records with the hero's y ($91FC). */
export function exits(a: number): Exit[] {
  const p = prg[0x1d64f + a] | (prg[0x1d695 + a] << 8);
  const out: Exit[] = [];
  if (!p) return out;
  const sewer = kind(a) === 1;
  // The scans stop at a 0 or at the first record starting past the hero's column ($8EA4, $9216): the
  // lists are sorted and one may run on into the next area's list, so a smaller start ends it too.
  for (let o = 0x1a000 + (p - 0xa000), last = 0; prg[o] && prg[o] >= last; o += sewer ? 5 : 4) {
    last = prg[o];
    if (sewer) {
      const [from, to, y, t, at] = prg.subarray(o, o + 5);
      out.push(t & 0x80 ? { from, to, y, target: -1, door: false, special: t, at } : { from, to, y, target: t, door: false, at });
    } else {
      const [from, to, t, at] = prg.subarray(o, o + 4);
      out.push({ from, to, target: t & 0x7f, door: !!(t & 0x80), at });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const nm = (t: number) => areaName(t) || `area ${h(t)}`;
  for (let a = 0; a < 70; a++) {
    const [mx, my] = marker(a);
    const recs = exits(a).map((e) =>
      e.target < 0 ? `cols ${h(e.from)}-${h(e.to)} y${h(e.y!)} → special ${h(e.special!)} ${h(e.at)}`
      : `cols ${h(e.from)}-${h(e.to)}${e.y !== undefined ? ' y' + h(e.y) : ''} → ${h(e.target)}${e.door ? '*' : ''} ${nm(e.target)} @col ${h(e.at)}`);
    console.log(`${h(a)} ${(areaName(a) || '-').padEnd(26)} kind ${kind(a)} pages ${pages(a)} (${(pages(a) + 1) * 256} px) street# ${h(prg[0x1d6db + a])} marker ${mx === 0xff ? 'x=hx/8+' + (a === 0x38 || a === 0x39 ? '60' : '20') : h(mx)},${my === 0xff ? 'y=B8-hx/8' : h(my)}`);
    for (const r of recs) console.log('     ' + r);
  }
}
