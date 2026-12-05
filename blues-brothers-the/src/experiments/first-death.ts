/**
 * With the pads a frame earlier (start-variants.ts early1): the frames the lives cell $0428 drops,
 * and stills every `step` frames over the `span` frames before the first drop
 * (runs/stills-early1-death/). STATES=0.
 *   node … src/experiments/first-death.ts [span 600] [step 30] [after 3000]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { inGame } from '../../libs/kit/src/game.ts';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';

const span = Number(process.argv[2] ?? 600);
const step = Number(process.argv[3] ?? 30);
const shift = (r: Run) => {
  r.pads.shift();
  r.pads2.shift();
};
let run = new Run();
shift(run);
let lives = -1;
// the first drop after `after` (game.json-free: argv[4], default 3000 — chapter 1's end moves the cell too)
const after = Number(process.argv[4] ?? 3000);
let first = -1;
const changes: string[] = [];
for (let f = 0; f <= 10000; f++) {
  run.to(f);
  const l = run.m.ram[0x428];
  if (l !== lives) changes.push(`${f}:${l.toString(16)}`);
  if (first < 0 && f > after && lives >= 0 && l < lives) first = f;
  lives = l;
}
console.log('$0428 changes (frame:value)', changes.join(' '));
console.log('first lives drop after', after, 'at frame', first);
const out = inGame('runs/stills-early1-death');
mkdirSync(out, { recursive: true });
run = new Run();
shift(run);
for (let f = 0; f <= first; f++) {
  run.to(f);
  if (f >= first - span && (first - f) % step === 0)
    writeFileSync(`${out}/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
