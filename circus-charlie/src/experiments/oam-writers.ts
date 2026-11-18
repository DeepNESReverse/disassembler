/**
 * Who builds the sprite page (`$0200-$02FF`, sent by DMA): over a stretch of the run, every
 * instruction that writes there, how often, and the CPU's X and Y at the time (the slot it draws?)
 * (STATUS §9).
 *   node --experimental-strip-types --no-warnings src/experiments/oam-writers.ts <from> <to>
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const [from, to] = process.argv.slice(2).map(Number);
const h = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
const core = new Core(parseRom(romFile()));
const cpu = (core as unknown as { cpu: { x: number; y: number } }).cpu;
const seen = new Map<number, { n: number; xs: Set<number>; ys: Set<number> }>();
let on = false;
(core as unknown as { onWrite: (a: number, v: number, pc: number) => void }).onWrite = (a, _v, pc) => {
  if (!on || a < 0x200 || a > 0x2ff) return;
  const s = seen.get(pc) ?? { n: 0, xs: new Set(), ys: new Set() };
  s.n++;
  s.xs.add(cpu.x);
  s.ys.add(cpu.y);
  seen.set(pc, s);
};
for (const f of readMovie()) {
  if (f.frame > to) break;
  on = f.frame >= from;
  core.buttons = f.buttons;
  core.runFrame();
}
for (const [pc, s] of [...seen].sort((p, q) => p[0] - q[0]))
  console.log(`$${h(pc, 4)} ×${s.n}  X ${[...s.xs].slice(0, 12).map((v) => h(v)).join(' ')}${s.xs.size > 12 ? ' …' : ''}  Y ${[...s.ys].slice(0, 8).map((v) => h(v)).join(' ')}${s.ys.size > 8 ? ' …' : ''}`);
