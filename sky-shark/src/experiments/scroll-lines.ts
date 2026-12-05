/**
 * How the picture is split and scrolled: on given frames of the run (our pad script, `$00BE` held at
 * `$80`), the nametable-plane x/y each visible line starts at (`m.lineX/lineY`, PPUCTRL, PPUMASK),
 * printed as runs of lines that scroll together; then the RAM cells whose value follows the field's
 * first-line y over the frames from `--from` to `--to` (y − cell constant, or y = 240 − cell …).
 *
 *   node --experimental-strip-types --no-warnings src/experiments/scroll-lines.ts [--from 1000] [--to 1400] [frame …]
 *
 * The cells first, then the frames given (only those after `--to`: the run goes forward only).
 */
import { Run } from '../../libs/kit/src/run.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const from = Number(opt('from') ?? 1000);
const to = Number(opt('to') ?? 1400);
const frames = positional().map(Number);
const run = new Run();
const m = run.m;
m.pins.set(0xbe, 0x80);
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const bands = () => {
  const out: string[] = [];
  let start = 0;
  for (let l = 1; l <= 240; l++) {
    const same = l < 240 && m.lineX[l] === m.lineX[start] && m.lineY[l] - m.lineY[start] === l - start &&
      m.lineCtrl[l] === m.lineCtrl[start] && m.lineMask[l] === m.lineMask[start];
    if (!same) {
      out.push(`  lines ${start}-${l - 1}: x ${m.lineX[start]} y ${m.lineY[start]}..${m.lineY[l - 1]} ctrl ${h(m.lineCtrl[start])} mask ${h(m.lineMask[start])}`);
      start = l;
    }
  }
  return out.join('\n');
};
// Cells against the first line's y.
run.to(from);
const ys: number[] = [];
const rams: Uint8Array[] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  ys.push(m.lineY[0]);
  rams.push(m.ram.slice());
}
const moved = new Set(ys).size;
console.log(`frames ${from}-${to}: line 0's y took ${moved} values (${ys[0]} … ${ys[ys.length - 1]})`);
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  const vs = rams.map((r) => r[a]);
  if (new Set(vs).size < 4) continue;
  const d0 = (ys[0] - vs[0]) & 0xff;
  const s0 = (ys[0] + vs[0]) & 0xff;
  const lag = (k: number) => k >= 1 && ((ys[k] - vs[k - 1]) & 0xff) === ((ys[1] - vs[0]) & 0xff);
  if (vs.every((v, k) => ((ys[k] - v) & 0xff) === d0)) console.log(`  $${h(a, 4)}: y = cell + ${d0} (mod 256)`);
  else if (vs.every((v, k) => ((ys[k] + v) & 0xff) === s0)) console.log(`  $${h(a, 4)}: y = ${s0} − cell (mod 256)`);
  else if (vs.every((_, k) => k === 0 || lag(k))) console.log(`  $${h(a, 4)}: y = the cell a frame before + ${(ys[1] - vs[0]) & 0xff}`);
}

for (const f of frames.filter((f) => f > to)) {
  run.to(f);
  console.log(`frame ${f}:\n${bands()}`);
}
