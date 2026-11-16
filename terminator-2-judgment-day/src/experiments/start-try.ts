/**
 * Starting on another level (STATUS §37): a new game's `LDX #$00` at `$8013` (the level index
 * `$06F8` into the order `$8037`: 6 1 3 5 0 8) -> `LDX #n` by a Genie code from the power-on; the
 * run's own pads to `pads` (the title, Start), then `hold` (right by default, immortal on) to the
 * end; per 120 frames the area `$D1`, the index, the T-800's health, lives, gun and x, and a picture
 * of `shot` frames into the level -> runs/start-<n>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/start-try.ts <n> [frames] [pads] [shot]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const n = Number(process.argv[2]);
const frames = Number(process.argv[3] ?? 2400);
const padsTo = Number(process.argv[4] ?? 1250);
const shot = Number(process.argv[5] ?? 400);
const run = new Run();
const m = run.m;
// PRESS=8 (Start), 1 (A)…: that pressed 2 frames in every 30 besides, for a scene that waits for it.
for (let f = padsTo; f < frames; f++) run.pads[f] = process.env.PRESS && f % 30 < 2 ? Number(process.env.PRESS) : Number(process.env.HOLD ?? 128);
gameGenie(m, [{ address: 0x8014, value: n, compare: 0x00 }, ...(process.env.MORTAL ? [] : SETS.immortal)]);
let area = -1, start = 0;
for (let f = 1; f < frames; f++) {
  run.to(f);
  if (m.ram[0xd1] !== area || f % 120 === 0) console.log(`${f}: area ${m.ram[0xd1]} index ${m.ram[0x6f8]} health ${m.ram[0x71b]} lives ${m.ram[0x71c]} gun ${m.ram[0xe9]} x ${m.ram[0x427] | (m.ram[0x428] << 8)}`);
  if (!start && m.ram[0x6f8] === n && m.ram[0x71b]) start = f; // the level begun: its index, the T-800 alive
  area = m.ram[0xd1];
  if (start && f === start + shot) {
    const px = m.ppu.pixels, b = Buffer.alloc(256 * 240 * 3);
    for (let i = 0; i < 256 * 240; i++) { b[i * 3] = (px[i] >> 16) & 255; b[i * 3 + 1] = (px[i] >> 8) & 255; b[i * 3 + 2] = px[i] & 255; }
    mkdirSync('runs', { recursive: true });
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '256x240', '-i', '-', `runs/start-${n}.png`], { input: b });
  }
}
