/**
 * Where this NES's line 241 (sync.ts' frame end) falls in FCEUX's cycle count at power-on, beside
 * FCEUX's own frame ends (`c` lines of a CAPTURE_TIMING capture), with $22 (the main loop's spin) at each.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-ends-boot.ts [dir fceux/trace-boot] [OFF 27280]
 */
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const dir = process.argv[2] ?? 'fceux/trace-boot';
const OFF = Number(process.argv[3] ?? 27280);
const ends: number[] = [];
const ram = new Uint8Array(0x800);
const r22: number[] = [];
for (const l of readFileSync(`${dir}/movie_capture.play.txt`, 'utf8').split('\n')) {
  if (l.startsWith('c ')) ends.push(Number(l.split(' ')[1]));
  if (l.startsWith('r ')) {
    const b = l.slice(2).trim();
    for (let i = 0; i + 6 <= b.length; i += 6) ram[parseInt(b.slice(i, i + 4), 16)] = parseInt(b.slice(i + 4, i + 6), 16);
  }
  if (l.startsWith('c ')) r22.push(ram[0x22]);
}
const m = new Machine(romFile());
let k = 0;
m.nes.beforeVblank = () => {
  console.log(`line 241 #${k}: FCEUX cycle ${m.cpu.cycles - OFF}, $22 ${m.ram[0x22].toString(16)} | FCEUX frame ${k + 1} ends ${ends[k]}, $22 ${r22[k]?.toString(16)}`);
  k++;
};
while (k < 10) m.frame(0, 0);
