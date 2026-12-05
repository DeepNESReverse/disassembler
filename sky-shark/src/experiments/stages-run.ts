/**
 * The whole game on our pad script with the plane kept alive (`$00BE` held at `$80`, STATUS §2) and no
 * buttons after the Start: every write to the stage cell `$0061` (frame, the instruction, the value),
 * the lives `$0021` when it is written, and a still 30 and 200 frames after each stage change
 * (runs/stages-run/<frame>.png) plus one every `--every` frames.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stages-run.ts [--to 60000] [--every 3000]
 *
 * Shows: how many stages, their order, and that the stage counter wraps (or the game ends).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const to = Number(opt('to') ?? 60000);
const every = Number(opt('every') ?? 3000);
const run = new Run();
const m = run.m;
m.pins.set(0xbe, 0x80);
const dir = 'runs/stages-run';
mkdirSync(dir, { recursive: true });
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
let pc = 0;
const shotsAt = new Set<number>();
m.hooks.exec = (p) => (pc = p);
m.hooks.write = (a, v) => {
  if (a === 0x61 || a === 0x21) {
    console.log(`frame ${run.frame + 1}: $${h(pc, 4)} (prg ${h(m.prgOffset(pc), 5)}) $00${h(a)} = ${h(v)}`);
    if (a === 0x61) [30, 200].forEach((d) => shotsAt.add(run.frame + 1 + d));
  }
};
for (let f = 1; f <= to; f++) {
  run.to(f);
  if (shotsAt.has(f) || (every && f % every === 0))
    writeFileSync(`${dir}/${f}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`played to ${to}: $0061 = ${h(m.ram[0x61])}, $0021 = ${h(m.ram[0x21])}`);
