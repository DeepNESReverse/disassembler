/**
 * The TAS up to a frame, then a pad held (the hero walks on his own): the camera, the hero and how
 * much of a column range of the record stands whole in the nametables — does the game draw a room
 * by its scrolling where the TAS never goes?
 *   node --experimental-strip-types --no-warnings src/experiments/hold-pad.ts <frame> <pad hex> <frames> <col from> <col to> [--png file]
 * pad bits: A 01, B 02, Select 04, Start 08, Up 10, Down 20, Left 40, Right 80.
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { decodeColumn, record } from '../level.ts';
import { draw } from '../render.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const [fromS, padS, nS, c0S, c1S] = process.argv.slice(2);
const from = Number(fromS);
const pad = parseInt(padS, 16);
const n = Number(nS);
const c0 = Number(c0S);
const c1 = Number(c1S);
const pngAt = process.argv.includes('--png') ? process.argv[process.argv.indexOf('--png') + 1] : null;
const run = new Run();
run.to(from);
const pads = (run as unknown as { pads: number[] }).pads;
for (let f = from; f <= from + n + 1; f++) pads[f] = pad;
const m = run.m as unknown as { ram: Uint8Array; ppu: { vram: Uint8Array }; lineX: Int16Array };
const rec = record(m.ram[0x537]);
const whole = () => {
  let w = 0;
  for (let k = c0; k < c1; k++) {
    const c = decodeColumn(rec, k);
    const pg = ((k >> 5) + 1) & 1 ? 0x400 : 0;
    let h = 0;
    for (let y = 0; y < 26; y++) if (m.ppu.vram[pg + (y + 4) * 32 + (k & 31)] === c[y]) h++;
    if (h === 26) w++;
  }
  return w;
};
for (let k = 0; k <= n; k += Math.max(1, n >> 4)) {
  run.to(from + k, { replay: true });
  console.log(`+${k}: camera ${m.ram[0x738] | (m.ram[0x739] << 8)}, hero ${m.ram[0x5d9] | (m.ram[0x5da] << 8)},${m.ram[0x5e6]}, page $064D ${m.ram[0x64d]}, columns ${c0}-${c1 - 1} whole: ${whole()}`);
}
if (pngAt) {
  const pg = (m.lineX[40] >> 8) & 1 ? 0x400 : 0;
  const tiles = new Uint8Array(32 * 26);
  const group = new Uint8Array(32 * 26);
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 32; x++) {
      const ny = y + 4;
      tiles[y * 32 + x] = m.ppu.vram[pg + ny * 32 + x];
      group[y * 32 + x] = (m.ppu.vram[pg + 0x3c0 + (ny >> 2) * 8 + (x >> 2)] >> (((ny >> 1) & 1) * 4 + ((x >> 1) & 1) * 2)) & 3;
    }
  const p = draw(rec, { w: 32, h: 26, tiles, group });
  writeFileSync(pngAt, encodePng(p.px, p.w, p.h, 1));
}
