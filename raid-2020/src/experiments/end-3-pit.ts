/**
 * Level 3's pit: the per-column records of kind `$1F` (scene 3 columns 89-102 and 153-169,
 * end-all-records.ts 3) run `$E737` when the hero is in their column (trigger 1, `$0508`): unless
 * `$05C5`/`$C3` are 0 or `$FC|$05EB|$A7` is set, X = record byte 2 is compared with `$05DF` and
 * Y = byte 3 with the feet `$05E1` (bit 6 of byte 1: fall above the line, else below), and the fall
 * script `$DC2C` is started (`$E76F`). This logs each `$E737` entry and each fall, walking from a
 * saved state with each pad of a list (one pad per line: `right`, `right+a`, …, or a script
 * `right 20,right+a 1,right 40`).
 *   end-3-pit.ts [from 1040] [frames 160] ['right' 'right+up' …]
 */
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { intoLevel } from '../visit.ts';
import { padScript } from './pad.ts';

const pos = positional();
const from = Number(pos[0] ?? 1040);
const frames = Number(pos[1] ?? 160);
const step = Number(opt('step') ?? 8);
const pads = pos.slice(2).length ? pos.slice(2) : ['right'];
const run = intoLevel(3);
const m = run.m;
run.to(from);
const s = saveState(m);
const h = (c: number) => m.ram[c].toString(16).padStart(2, '0');
const in0 = (pc: number, a: number) => pc === a && m.prgOffset(pc) === (a & 0x7fff);
let log: string[] = [];
const prevExec = m.hooks.exec!;
m.hooks.exec = (pc) => {
  prevExec(pc);
  if (in0(pc, 0xe749)) log.push(`${run.frame} col ${m.ram[0x51b]} test X ${h(0x5a9)} vs $5df ${h(0x5df)}, Y ${h(0x5aa)} vs feet ${h(0x5e1)} ($5a8 ${h(0x5a8)})`);
  if (in0(pc, 0xe767)) log.push(`${run.frame} FALL at col ${m.ram[0x51b]}`);
};
const prevV = m.nes.beforeVblank!;
let script: number[] = [];
m.nes.beforeVblank = () => {
  prevV();
  const i = run.frame - from;
  m.nes.buttons = script[Math.min(i, script.length - 1)] ?? 0;
};
for (const p of pads) {
  loadState(m, s);
  run.frame = from;
  script = padScript(p.includes(' ') ? p : `${p} 1`);
  log = [];
  const trail: string[] = [];
  for (let f = from + 1; f <= from + frames; f++) {
    run.to(f);
    if ((f - from) % step === 0) trail.push(`${f}:c${m.ram[0x508]} x${h(0x5e0)} f${h(0x5e1)} d${h(0x5df)} ${h(0x5c5)}/${h(0xfc)}/${h(0xfd)}/${h(0x5eb)}`);
  }
  console.log(`== ${p}: camera ${m.ram[0x3e2] * 256 + m.ram[0x3fc]} col ${m.ram[0x508]} feet ${h(0x5e1)} $5df ${h(0x5df)}`);
  console.log('  ' + trail.join(' '));
  console.log('  ' + (log.slice(0, 14).join('\n  ') || 'no $E737'));
}
