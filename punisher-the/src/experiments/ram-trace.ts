/**
 * The whole movie's RAM, for finding cells offline: all 2 KB every `EVERY` frames into
 * runs/ram-trace.bin (frame as u32 + 2048 bytes a record), and the scroll `$C9/$CA`, `$CC` and
 * the PPU's ctrl/scroll per frame into runs/ram-trace-frames.bin (u32 frame, u16 scroll, u8 $CC,
 * u8 ctrl, u16 PPU x as the frame's line 100 had it).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/ram-trace.ts [from] [to] [every]
 */
import { closeSync, openSync, writeSync } from 'node:fs';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? Infinity);
const every = Number(process.argv[4] ?? 30);
const run = Run.at(from);
const end = Math.min(to, run.pads.length - 1);
const big = openSync('runs/ram-trace.bin', 'w');
const small = openSync('runs/ram-trace-frames.bin', 'w');
const ppu = run.m.ppu as unknown as { scanline(l: number): void; ctrl: number; fineX?: number; t?: number; v?: number };
let lineX = 0;
let lineCtrl = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  scanline(l);
  if (l === 100) {
    lineCtrl = ppu.ctrl;
    lineX = (((ppu.v ?? 0) & 0x1f) << 3) | (ppu.fineX ?? 0) | ((ppu.v ?? 0) & 0x400 ? 256 : 0);
  }
};
const rec = Buffer.alloc(8);
const head = Buffer.alloc(4);
for (let f = from + 1; f <= end; f++) {
  run.to(f);
  const r = run.m.ram;
  rec.writeUInt32LE(f, 0);
  rec.writeUInt16LE(r[0xc9] | (r[0xca] << 8), 4);
  rec[6] = r[0xcc];
  rec[7] = lineCtrl;
  writeSync(small, rec);
  writeSync(small, Buffer.from([lineX & 0xff, lineX >> 8]));
  if (f % every === 0) {
    head.writeUInt32LE(f, 0);
    writeSync(big, head);
    writeSync(big, r);
  }
  if (f % 20000 === 0) console.log(`frame ${f}`);
}
closeSync(big);
closeSync(small);
console.log(`to ${end}`);
