/** Pictures of the run with an RNG shift D at frame 8: --from F --to G --every N --d D --flags '{…}' --out runs/dir */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const from = Number(opt('--from', '0')), to = Number(opt('--to', '1000')), every = Number(opt('--every', '50'));
const D = Number(opt('--d', '0')), dir = opt('--out', 'runs/shots');
const shifts = new Map(opt('--shifts', '').split(',').filter(Boolean).map((p) => p.split(':').map(Number) as [number, number]));
if (D) shifts.set(8, D);
const step = (x: number, n: number) => { for (let i = 0; i < ((n % 256) + 256) % 256; i++) x = (x * 5 + 0x13) & 255; return x; };
mkdirSync(dir, { recursive: true });
const movie = readMovie();
const m = new Machine(romFile(), JSON.parse(opt('--flags', '{}')));
let at = 0;
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
while (at <= to) {
  const d = shifts.get(at); if (d) m.ram[0x41] = step(m.ram[0x41], d);
  m.frame(m.nes.buttons);
  const f = at - 1;
  if (f >= from && (f - from) % every === 0) writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
