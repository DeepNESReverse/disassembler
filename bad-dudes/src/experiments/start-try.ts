/**
 * Starting on another level (STATUS §11): a new game's first level, `$C902 LDA $0109 / STA $02C0`,
 * read instead from a byte of the fixed bank that holds n (gg-try.ts `startN`). The run's own pads to
 * frame 290 (the title, Start at 282), then none; the codes on from the power-on, immortal too unless
 * MORTAL; per change of the level and every 300 frames its cells, and a picture `shot` frames after
 * the level's time is set (`$0204`, the level begun) -> runs/start-<n>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/start-try.ts <n 1-6> [frames] [shot]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const n = Number(process.argv[2]);
const frames = Number(process.argv[3] ?? 900);
const shot = Number(process.argv[4] ?? 120);
const run = new Run();
const m = run.m;
const r = m.ram;
for (let f = 290; f < frames; f++) run.pads[f] = Number(process.env.HOLD ?? 0);
gameGenie(m, [...(n ? SETS[`start${n}`] : []), ...(process.env.MORTAL ? [] : SETS.immortal)]);
let level = -1, begun = 0, time = -1;
mkdirSync('runs', { recursive: true });
for (let f = 1; f < frames; f++) {
  run.to(f);
  if (r[0x2c0] !== level || f % 300 === 0) console.log(`${f}: level ${r[0x2c0]} health ${r[0x2ab]} lives ${r[0x2be]} time ${r[0x204]} x ${r[0x2a6] | (r[0x2a7] << 8)}`);
  level = r[0x2c0];
  if (f > 284 && !begun && r[0x204] !== time && time === 0) begun = f;
  time = r[0x204];
  if (begun && f === begun + shot) {
    writeFileSync(`runs/start-${n}.png`, encodePng(m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array, WIDTH, 240, 1));
    console.log(`${f}: runs/start-${n}.png (the time set at ${begun})`);
  }
}
