/**
 * Which cells move with the pad? Into level 1 by our pad script, then <pad> held from movie frame
 * <from> for <n> frames: the cells whose value never goes down and rises at least <min> times
 * (with "right": the hero's x or the camera), and the pad cells $038D/$038F on the last frame.
 *   hero-cells.ts [pad right] [from 490] [n 60] [min 8]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';
import { buttonsOf } from './pad.ts';

const pos = positional();
const pad = buttonsOf(pos[0] ?? 'right');
const [from, n, min] = [Number(pos[1] ?? 490), Number(pos[2] ?? 60), Number(pos[3] ?? 8)];
const run = new Run();
const m = run.m;
run.to(from - 1);
const prev = m.nes.beforeVblank!;
m.nes.beforeVblank = () => { prev(); m.nes.buttons = pad; };
const first = m.ram.slice();
let last = m.ram.slice();
const ups = new Uint16Array(0x800);
const down = new Uint8Array(0x800);
for (let f = from; f < from + n; f++) {
  run.to(f);
  for (let c = 0; c < 0x800; c++) {
    if (m.ram[c] > last[c]) ups[c]++;
    else if (m.ram[c] < last[c]) down[c] = 1;
  }
  last = m.ram.slice();
}
const out = [...ups].map((u, c) => [c, u]).filter(([c, u]) => u >= min && !down[c])
  .map(([c, u]) => `$${c.toString(16).padStart(4, '0')} ${first[c].toString(16)}→${m.ram[c].toString(16)} (${u} rises)`);
console.log(out.slice(0, 30).join('\n'));
console.log(`pad held $038D=${m.ram[0x38d].toString(16)}`);
