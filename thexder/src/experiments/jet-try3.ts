/** Down held N frames, then a direction: the mode ($3E) and position each frame. */
import { Run } from '../run.ts';
import { BUTTON as K, saveState, loadState } from '../machine.ts';
const run = new Run(); run.to(900); const m = run.m;
m.nes.beforeVblank = undefined; m.atFrameStart = undefined;
const s0 = saveState(m);
for (const n of [8, 12, 20]) for (const [dn, d] of [['R', K.right], ['UR', K.up | K.right], ['U', K.up], ['0', 0]] as [string, number][]) {
  loadState(m, s0);
  let line = '';
  for (let i = 0; i < n; i++) { m.frame(K.down); line += m.ram[0x3e] === 4 ? 'J' : 'r'; }
  line += '|';
  const pos: string[] = [];
  for (let i = 0; i < 90; i++) { m.frame(d); line += m.ram[0x3e] === 4 ? 'J' : 'r'; if (i % 15 === 14) pos.push(`${m.ram[0x3d].toString(16)},${m.ram[0x3c].toString(16)}`); }
  console.log(`D${n} ${dn}`.padEnd(7), line, pos.join(' '));
}
