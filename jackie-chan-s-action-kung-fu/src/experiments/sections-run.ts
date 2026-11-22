/**
 * Every section switch the run makes (STATUS §4): `$F2B8` takes header index (1, or $0D in area
 * `$16`) + `$0732` of the area's bank and loads its layout into `$21/$22` at `$F2F5`. Printed: the
 * frame, `$C5`, the bank, `$0732` and the section header's address.
 *   node --experimental-strip-types --no-warnings src/experiments/sections-run.ts
 */
import { runNear } from '../state-cache.ts';

const run = runNear(40);
const m = run.m;
let last = '';
m.hooks.exec = (pc) => {
  if (pc !== 0xf2f5) return;
  const a = m.ram[0] | (m.ram[1] << 8);
  const s = `frame ${run.frame + 1} $C5=${m.ram[0xc5].toString(16)} bank ${m.ram[0x87]} $0732=${m.ram[0x732]} section header $${a.toString(16)} (PRG ${m.prgOffset(a).toString(16)})`;
  if (s !== last) console.log(s);
  last = s;
};
run.to(run.pads.length - 1);
