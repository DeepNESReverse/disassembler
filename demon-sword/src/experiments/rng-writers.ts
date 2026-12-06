/** Who writes $41 (the RNG) other than the main loop's spin at $DE6D, over the first --until frames. */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const until = Number(process.argv[2] ?? 3000);
const movie = readMovie();
const m = new Machine(romFile(), { dmaCycles: 514 });
let at = 0;
const seen = new Map<string, number>();
m.hooks.write = (a, v) => {
  if (a === 0x41 && m.cpu.pc !== 0xde6f) {
    const k = m.cpu.pc.toString(16);
    if (!seen.has(k)) console.log(`frame ${at} pc ${k} writes ${v.toString(16)}`);
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
while (at <= until) m.frame(m.nes.buttons);
console.log([...seen]);
