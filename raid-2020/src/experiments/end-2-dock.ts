/**
 * Level 2's end: scene 2's column 108 (x 864) holds the record `37 41 83 8B` (end-all-records.ts 2):
 * kind `$37`, handler `$EA3C`, trigger mask `$E2EF+$37` = `$0D` (the hero's column `$0508`, 1; or 4 / 8),
 * row `$05A8 & $1F` = 1, which `$E22D-$E237` wants inside the hero's rows `$05D5..$05D6` (= `$0534`,
 * `$0533`, set at `$E19A`). `$EA3C` looks for a must-be-killed object (`$A197,X & ($05A8 & $C0) >> 3`)
 * left in the scene's columns: one left → retry `$05AA` (`$8B`), none → success `$05A9` (`$83`), the
 * next scene through `$0589` (`$EA75`). This logs the hero's column/rows and every `$E1F3` (a record
 * triggered) / `$EA3C` entry along visit.ts's walk of level 2.
 * With `--pad <script>` (pad.ts' `padScript`, e.g. `right+up 200`) the pad is replaced from `--from`.
 *   end-2-dock.ts [to 2600] [--every 60] [--from 900 --pad 'right+up 400']
 */
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';
import { intoLevel } from '../visit.ts';
import { padScript } from './pad.ts';

const to = Number(positional()[0] ?? 2600);
const every = Number(opt('every') ?? 60);
const run = intoLevel(2);
const m = run.m;
const h = (c: number) => m.ram[c].toString(16).padStart(2, '0');
const in0 = (pc: number, a: number) => pc === a && m.prgOffset(pc) === (a & 0x7fff);
const seen = new Set<string>();
const from = Number(opt('from') ?? 0);
const script = opt('pad') ? padScript(opt('pad')!) : [];
const prevV = m.nes.beforeVblank!;
m.nes.beforeVblank = () => {
  prevV();
  if (script.length && run.frame >= from) m.nes.buttons = script[Math.min(run.frame - from, script.length - 1)];
};
const prevExec = m.hooks.exec!;
m.hooks.exec = (pc) => {
  prevExec(pc);
  if (in0(pc, 0xe1f3) && m.ram[0x5d7] !== 2) {
    const k = `${m.nes.cpu.x}/${m.ram[0x5d7]}`;
    if (!seen.has(k)) seen.add(k), console.log(`${run.frame}: record col ${m.nes.cpu.x} kind $${m.ram[0x600 + m.nes.cpu.x].toString(16)} trigger $${h(0x5d7)} rows $${h(0x5d5)}-$${h(0x5d6)}`);
  }
  if (in0(pc, 0xea3c)) console.log(`${run.frame}: $EA3C (level 2's end record)`);
};
for (let f = 489; f <= to; f++) {
  run.to(f);
  if (f % every === 0)
    console.log(`${f}: camera ${m.ram[0x3e2] * 256 + m.ram[0x3fc]} col $0508=${m.ram[0x508]} rows $0534=${h(0x534)} $0533=${h(0x533)} x ${h(0x5e0)} feet ${h(0x5e1)} $05C5=${h(0x5c5)} $0500=${h(0x500)} $0589=${h(0x589)} $05DC=${h(0x5dc)} $0513=${h(0x513)} $0501=${h(0x501)}`);
}
