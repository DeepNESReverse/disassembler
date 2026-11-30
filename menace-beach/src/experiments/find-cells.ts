/**
 * Cells that count down a few times over the movie (lives, hearts) or up (worlds): every RAM cell
 * whose value changes 2-8 times, with the frames, played here from the .fm2.
 *   node --experimental-strip-types --no-warnings src/experiments/find-cells.ts [movie.fm2]
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { fm2Pads } from '../run.ts';

const pads = fm2Pads(process.argv[2]);
const m = new Machine(romFile());
const last = new Int16Array(0x800).fill(-1);
const changes: [number, number][][] = Array.from({ length: 0x800 }, () => []);
for (let f = 0; f < pads.length; f++) {
  m.frame(pads[f]);
  for (let a = 0; a < 0x800; a++) {
    if (m.ram[a] !== last[a]) {
      if (f > 60) changes[a].push([f, m.ram[a]]);
      last[a] = m.ram[a];
    }
  }
}
for (let a = 0; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= 2 && c.length <= 8 && c.every(([, v]) => v <= 16)) {
    console.log(`$${a.toString(16).padStart(4, '0')} ${c.map(([f, v]) => `${f}:${v}`).join(' ')}`);
  }
}
