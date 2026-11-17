/**
 * What a pickup neither the run nor our walks take gives (STATUS §11): on a walk through a side area
 * (src/detours.ts, `<map>` l1a1 or l2a1) or on the run (`run`), once slot 11 holds the kind, the hero
 * is put on the ledge 40 above the slot (`$91`), at x from 24 left of the slot's to 8 right until
 * one takes it, Down held 20 frames — the take (`$EF94`) is Down with the hero's box over slot 11's
 * (`$F242`); then the cells the take writes, and the status bar AFTER frames on →
 * runs/pickup-try-<map>.png (its top 64 lines, ×2).
 *   AFTER=150 node --experimental-strip-types --no-warnings src/experiments/pickup-try.ts <map|run> <kind hex>
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { detourRun } from '../detours.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const map = process.argv[2];
const kind = parseInt(process.argv[3], 16);
const run = map === 'run' ? Object.assign(new Run(), { start: 790, end: 0 }) : detourRun(map);
if (map === 'run') run.end = run.pads.length - 1;
const r = run.m.ram;
let f = run.start;
for (; f <= run.end; f++) {
  run.to(f);
  if (r[0x5b] && r[0xc3] === kind) break;
}
if (f > run.end) throw new Error(`slot 11 never holds $${kind.toString(16)}`);
const sx = (r[0x84 + 11] << 8) | r[0x77 + 11];
const sy = r[0x91 + 11];
console.log(`frame ${f}: slot 11 $${kind.toString(16)} at ${sx},${sy}; hero ${(r[0x84] << 8) | r[0x77]},${r[0x91]}`);
const DOWN = 32;
const s = saveState(run.m);
let took: number | null = null;
for (let dx = -24; dx <= 8 && took === null; dx += 2) {
  loadState(run.m, s);
  run.frame = f;
  const x = sx + dx;
  (r[0x77] = x & 255), (r[0x84] = x >> 8), (r[0x91] = sy - 40);
  const before = r.slice(0x600, 0x700);
  for (let i = 1; i <= 20; i++) {
    run.pads[f + i] = DOWN;
    run.to(f + i);
    if (!r[0x5b]) {
      took = dx;
      const changed = [0x640, 0x646, 0x648, 0x6a0, 0x6a1, 0x6a2, 0x6a3, 0x6a4].filter((a) => r[a] !== before[a - 0x600]).map((a) => `$${a.toString(16).toUpperCase()} ${before[a - 0x600]}→${r[a]}`);
      console.log(`hero put at x ${x} (slot ${dx >= 0 ? '+' : ''}${dx}): taken on +${i}; ${changed.join(', ')}; request $47 ${r[0x47].toString(16)}`);
      break;
    }
  }
}
if (took === null) console.log('not taken from any x');
for (let i = 21; i <= Number(process.env.AFTER ?? 80); i++) {
  run.pads[f + i] = 0;
  run.to(f + i);
}
const pic = run.m.ppu.pixels;
const out: number[] = [];
for (let y = 0; y < 64; y++) for (let x = 0; x < WIDTH; x++) out.push(pic[y * WIDTH + x] & 0xffffff);
writeFileSync(`runs/pickup-try-${map}.png`, encodePng(out, WIDTH, 64, 2));
