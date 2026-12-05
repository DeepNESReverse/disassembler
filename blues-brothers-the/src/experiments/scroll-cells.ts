/**
 * Which RAM cells follow the PPU's scroll in play (the camera cells)? For every frame of a stretch,
 * the scroll the field was drawn with (machine.ts lineX/lineY of line 120), and every RAM pair
 * (lo, hi) whose 16-bit value changes from frame to frame as the scroll does (x wrapping at 512, y at
 * 240), with the RAM taken 0, 1 or −1 frames from the picture.
 * The run, 2000-2300 (chapter 2): lag −1 x `$07:$08`, y `$09:$0A` — the picture after frame f has
 * the scroll of the camera after f − 1, x mod 512 and y mod 240 (`--print` 2000 2010 shows it).
 *   node --experimental-strip-types --no-warnings src/experiments/scroll-cells.ts <from> <to> [--print]
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const print = process.argv.includes('--print');
const run = new Run();
const m = run.m;
const xs: number[] = [];
const ys: number[] = [];
const rams: Uint8Array[] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  if ((m.lineMask[120] & 0x08) === 0) continue;
  xs.push(m.lineX[120]);
  ys.push(m.lineY[120]);
  rams.push(m.ram.slice(0, 0x800));
  if (print) console.log(f, 'x', m.lineX[16], m.lineX[120], m.lineX[232], 'y', m.lineY[16], m.lineY[120], m.lineY[232], 'ctrl', m.lineCtrl[120].toString(16));
}
const distinct = (a: number[]) => new Set(a).size;
console.log(`${xs.length} frames; distinct x ${distinct(xs)}, y ${distinct(ys)}`);
// A camera cell pair (lo, hi) moves as the scroll does: its frame-to-frame change equals the
// scroll's (the scroll's change taken within ±128; y wraps at 240).
for (const lag of [0, 1, -1])
for (const [name, s, mod] of [['x', xs, 512], ['y', ys, 240]] as const) {
  const ds = s.slice(1).map((v, i) => { const d = (((v - s[i]) % mod) + mod) % mod; return d > mod / 2 ? d - mod : d; });
  const hits: string[] = [];
  for (let lo = 0; lo < 0x800; lo++)
    for (let hi = lo + 1; hi <= Math.min(0x7ff, lo + 0x40); hi++) {
      let ok = true;
      for (let i = 2; i < rams.length - 1 && ok; i++) {
        const j = i + lag;
        const a = rams[j - 1][lo] | (rams[j - 1][hi] << 8);
        const b = rams[j][lo] | (rams[j][hi] << 8);
        if (b - a !== ds[i - 1]) ok = false;
      }
      if (ok && distinct(rams.map((r) => r[lo])) > 2) hits.push(`$${lo.toString(16)}:$${hi.toString(16)}`);
    }
  console.log(`lag ${lag}`, name, hits.slice(0, 30).join(' '));
}
