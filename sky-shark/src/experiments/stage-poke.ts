/**
 * Into stage n without playing: our pad script (Start on frames 20-21) to frame `--at`, then
 * `$0061` (player 1's stage, 0-4) poked to n, `$00BE` held at `$80`, and the game left to run.
 * Prints every instruction that reads `$0061` after the poke (the first ones load the stage) and
 * writes runs/stage-poke/<n>-<frame>.png at `--shots` frames.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stage-poke.ts [--at 30] [--shots 240,600,1200] [n …]
 *
 * Compare the stills with the stages reached by playing (stages-run.ts) to see that n alone picks
 * the stage: its ground, its palette, its enemies from the first screen on.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const at = Number(opt('at') ?? 30);
const shots = String(opt('shots') ?? '240,600,1200').split(',').map(Number);
const stages = positional().length ? positional().map(Number) : [0, 1, 2, 3, 4];
const dir = 'runs/stage-poke';
mkdirSync(dir, { recursive: true });
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
for (const n of stages) {
  const run = new Run();
  const m = run.m;
  run.to(at);
  m.ram[0x61] = n;
  m.pins.set(0xbe, 0x80);
  const readers = new Map<number, [number, number]>();
  let pc = 0;
  m.hooks.exec = (p) => (pc = p);
  m.hooks.read = (a) => {
    if (a === 0x61 && !readers.has(pc)) readers.set(pc, [run.frame + 1, m.prgOffset(pc)]);
  };
  for (const f of shots) {
    run.to(f);
    writeFileSync(`${dir}/${n}-${f}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  const list = [...readers].map(([p, [f, o]]) => `$${h(p, 4)} (prg ${h(o, 5)}) on frame ${f}`).join(' ');
  console.log(`stage ${n} (poked on frame ${at}): $0061 = ${h(m.ram[0x61])} on frame ${run.frame}; read by ${list}`);
}
