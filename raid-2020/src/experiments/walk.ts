/**
 * Into level 1 with our pad script, then the pad held (default right) from movie frame 490: the
 * picture's scroll per line group (`m.lineX/lineY`, PPUMASK) every --every frames, and the RAM cells
 * that follow the field's x scroll (low byte equal to lineX on the field's lines, on ≥ 90% of frames).
 *   walk.ts [to 2500] [--pad right+b] [--every 200] [--shots dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';
const pos = positional();
import { buttonsOf } from './pad.ts';

const to = Number(pos[0] ?? 2500);
const pad = buttonsOf(opt('pad') ?? 'right');
const every = Number(opt('every') ?? 200);
const shots = opt('shots') ?? '';
if (shots) mkdirSync(shots, { recursive: true });
const run = new Run();
const m = run.m;
run.to(489);
const prev = m.nes.beforeVblank!;
m.nes.beforeVblank = () => { prev(); m.nes.buttons = pad; };
const hits = new Uint32Array(0x800);
let n = 0;
for (let f = 490; f <= to; f++) {
  run.to(f);
  const x = m.lineX[100] & 0xff;
  n++;
  for (let c = 0; c < 0x800; c++) if (m.ram[c] === x) hits[c]++;
  if (f % every === 0) {
    const groups: string[] = [];
    let s = 0;
    for (let l = 1; l <= 240; l++) {
      if (l === 240 || m.lineX[l] !== m.lineX[s] || m.lineY[l] - m.lineY[s] !== l - s || m.lineMask[l] !== m.lineMask[s]) {
        groups.push(`${s}-${l - 1}:x${m.lineX[s]},y${m.lineY[s]},m${m.lineMask[s].toString(16)}`);
        s = l;
      }
    }
    console.log(`${f}: ${groups.join(' ')}`);
    if (shots) writeFileSync(`${shots}/${f}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
const best = [...hits].map((h, c) => [c, h]).filter(([, h]) => h >= n * 0.9).map(([c, h]) => `$${c.toString(16).padStart(4, '0')}(${h}/${n})`);
console.log('cells = field x scroll:', best.join(' '));
