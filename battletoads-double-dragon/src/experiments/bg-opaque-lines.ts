/**
 * The background's opaque pixels at some x on some lines of a movie frame, as this NES's PPU drew
 * them (`bgOpaque` after each line), with the line's scroll, PPUMASK and PPUCTRL.
 *   node --experimental-strip-types --no-warnings src/experiments/bg-opaque-lines.ts <frame> <line from> <line to> <x …>
 */
import { runAt } from '../state-cache.ts';

const [f, lo, hi, ...xs] = process.argv.slice(2).map(Number);
const run = runAt(f - 1);
const ppu = run.m.ppu as unknown as { scanline(l: number): void; bgOpaque: Uint8Array; mask: number; ctrl: number; y: number; t: number; fineX: number; oam: Uint8Array };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line >= lo && line <= hi)
    console.log(`line ${line}: y ${ppu.y} mask ${ppu.mask.toString(16)} ctrl ${ppu.ctrl.toString(16)} oam0 ${[...ppu.oam.subarray(0, 4)].map((v) => v.toString(16)).join(' ')} bg ${xs.map((x) => `${x}:${ppu.bgOpaque[x]}`).join(' ')}`);
};
run.to(f);
