/** Which press makes the jet ($3E = 4: drawn 2×2) and keeps it: $3E per frame after each press. */
import { Run } from '../run.ts';
import { BUTTON as K, saveState, loadState } from '../machine.ts';
const run = new Run(); run.to(900); const m = run.m;
m.nes.beforeVblank = undefined; m.atFrameStart = undefined;
const s0 = saveState(m);
const seqs: [string, number[]][] = [
  ['A tap, R', [K.A, K.A, ...Array(60).fill(K.right)]],
  ['A hold R', Array(62).fill(K.A | K.right)],
  ['D hold', Array(62).fill(K.down)],
  ['D+A tap, UR', [K.down | K.A, K.down | K.A, ...Array(60).fill(K.up | K.right)]],
  ['U, A, R', [...Array(8).fill(K.up), K.A, K.A, ...Array(52).fill(K.right)]],
  ['U, A, UR', [...Array(8).fill(K.up), K.A, K.A, ...Array(52).fill(K.up | K.right)]],
  ['Sel', [K.select, K.select, ...Array(60).fill(K.right)]],
];
for (const [n, seq] of seqs) {
  loadState(m, s0);
  let line = '';
  for (const b of seq) { m.frame(b); line += m.ram[0x3e] === 4 ? 'J' : 'r'; }
  console.log(n.padEnd(12), line, `${m.ram[0x3d].toString(16)},${m.ram[0x3c].toString(16)}`);
}
