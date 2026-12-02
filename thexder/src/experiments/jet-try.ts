/** How the jet moves: from frame 900 of the explore run, down+A, then each direction held. */
import { Run } from '../run.ts';
import { BUTTON as K, saveState, loadState } from '../machine.ts';
const run = new Run(); run.to(900); const m = run.m;
m.nes.beforeVblank = undefined; m.atFrameStart = undefined;
const s0 = saveState(m);
const dirs: [string, number][] = [['R', K.right], ['UR', K.up | K.right], ['U', K.up], ['DR', K.down | K.right], ['none', 0], ['L', K.left], ['RB', K.right | K.B]];
for (const [n, d] of dirs) {
  loadState(m, s0);
  for (let i = 0; i < 10; i++) m.frame(K.down | K.A);
  const log: string[] = [];
  for (let i = 0; i < 80; i++) { m.frame(d); if (i % 8 === 0) log.push(`${m.ram[0x3d].toString(16)},${m.ram[0x3c].toString(16)} 3e${m.ram[0x3e]} 46:${m.ram[0x46].toString(16)} e${m.ram[0xd8]}`); }
  console.log(n.padEnd(4), log.join(' | '));
}
