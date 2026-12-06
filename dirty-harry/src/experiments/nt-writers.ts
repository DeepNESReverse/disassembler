/**
 * Who writes the nametable during a visit: every `$2007` write to rows `r0`-`r1` of the nametables
 * between visit frames `from` and `to`, with the PC and the bank there.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-writers.ts <level> <from> <to> <r0> <r1>
 */
import { BUTTON, Visit } from '../visit.ts';

const [lv, from, to, r0, r1] = process.argv.slice(2).map(Number);
const v = new Visit(lv as 1 | 2 | 3);
const m = v.m;
let f = 0;
const seen = new Map<string, number>();
v.onFrame = () => void f++;
m.hooks.step = (pc: number, op: number) => {
  if (f < from || f > to) return;
  if ((op === 0x8d || op === 0x8e || op === 0x8c || op === 0x9d || op === 0x99) && m.peek(pc + 1) === 0x07 && m.peek(pc + 2) === 0x20) {
    const a = m.vramAddress & 0x3fff;
    if (a >= 0x2000 && a < 0x3000) {
      const row = ((a & 0x3ff) >> 5);
      if (row >= r0 && row <= r1) {
        const k = `frame ${f} pc ${pc.toString(16)} prg ${m.prgOffset(pc).toString(16)} addr ${a.toString(16)}`;
        seen.set(k, (seen.get(k) ?? 0) + 1);
      }
    }
  }
};
const steps = [[BUTTON.right, 30], [BUTTON.right | BUTTON.A, 10], [BUTTON.right | BUTTON.B, 4]] as const;
while (f <= to) for (const [b, k] of steps) v.press(b, k);
for (const [k, n] of seen) console.log(k, n > 1 ? `×${n}` : '');
