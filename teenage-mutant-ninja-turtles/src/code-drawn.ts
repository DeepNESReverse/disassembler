/**
 * The picture of the one room drawn by code rather than from map data (level.ts CODE_DRAWN, area
 * 5's Technodrome fight): the background of the run's frame FRAME, the field's lines 4-195 (the
 * world's 192 rows under the camera at 0, 0), sprites left out.
 *   node --experimental-strip-types --no-warnings src/code-drawn.ts   → out/levels/in-5-6.png
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CODE_DRAWN } from './level.ts';
import { runNear } from './state-cache.ts';

const FRAME = Number(process.env.FRAME ?? 49800);
const run = runNear(FRAME);
const r = run.m.ram;
if (r[0x5c] !== 1 || r[0x5d] !== 6 || r[0x48] !== 4) throw new Error(`frame ${FRAME} is not ${CODE_DRAWN}`);
const p = run.m.ppu as unknown as { background: Uint32Array; palette: Uint8Array };
const back = NES_RGB[p.palette[0] & 0x3f];
const out = new Uint32Array(256 * 192);
for (let y = 0; y < 192; y++)
  for (let x = 0; x < 256; x++) {
    const v = p.background[(y + 4) * 256 + x];
    out[y * 256 + x] = v === 0 || v === undefined || v > 0xffffff ? back : v;
  }
writeFileSync(`out/levels/${CODE_DRAWN}.png`, encodePng(out, 256, 192, 1));
console.log(`out/levels/${CODE_DRAWN}.png from frame ${FRAME}, camera ${r[0x4f] | (r[0x50] << 8)},${r[0x51] | (r[0x52] << 8)}`);
