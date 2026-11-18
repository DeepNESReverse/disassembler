/**
 * Every write to the given RAM cells over the run (the movie's own pads), with the instruction, the
 * value and the first frame: who sets what (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/cell-writers.ts 63,61,60 [to frame]
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const cells = new Set(process.argv[2].split(',').map((c) => parseInt(c, 16)));
const to = Number(process.argv[3] ?? Infinity);
const h = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
const core = new Core(parseRom(romFile()));
const seen = new Map<string, { n: number; first: number }>();
let frame = 0;
(core as unknown as { onWrite: (a: number, v: number, pc: number) => void }).onWrite = (a, v, pc) => {
  if (!cells.has(a)) return;
  const k = `$${h(a, 4)}=${h(v)} at $${h(pc, 4)}`;
  const s = seen.get(k);
  if (s) s.n++;
  else seen.set(k, { n: 1, first: frame });
};
for (const f of readMovie()) {
  if (f.frame > to) break;
  frame = f.frame;
  core.buttons = f.buttons;
  core.runFrame();
}
for (const [k, s] of seen) console.log(`${k} ×${s.n} (first frame ${s.first})`);
