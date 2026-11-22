/**
 * Where Hamton's carrot count happens in the run (STATUS §9): every time the code at bank 11's
 * `$BBD4` (the carrots against 30, `$07E1`) or `$BC21` (one carrot counted off) runs, with the part,
 * the section, the slot X and its kind `$0440,X`, the carrots and the lives.
 *   node --experimental-strip-types --no-warnings src/experiments/hamton-run.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const r = m.ram;
const cpu = m.nes.cpu as unknown as { x: number };
let last = '';
m.hooks.exec = (pc) => {
  if (pc !== 0xbbd4 && pc !== 0xbc21 && pc !== 0xbc46) return;
  if (m.prgOffset(pc) >> 13 !== 11) return;
  const what = pc === 0xbbd4 ? 'check' : pc === 0xbc21 ? 'count' : 'life';
  const k = `${what} part ${r[0x53].toString(16)} section ${r[0x63a].toString(16)} slot ${cpu.x} kind ${r[0x440 + cpu.x].toString(16)}`;
  if (k !== last || what === 'life') console.log(`${run.frame + 1}: ${k} carrots ${r[0x7e1]} lives ${r[0x7e0]}`);
  last = k;
};
run.to(run.pads.length - 1);
