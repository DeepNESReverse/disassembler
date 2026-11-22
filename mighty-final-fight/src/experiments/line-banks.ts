/**
 * The CHR banks in the eight 1 KB slots, line by line, on a frame of the run: where the IRQ switches
 * them (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/line-banks.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const run = new Run();
const m = run.m;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
let last = '';
ppu.scanline = (line) => {
  scanline(line);
  if (run.frame + 1 !== f || line > 239) return;
  const k = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10).toString(16).padStart(2, '0')).join(' ');
  if (k !== last) console.log(`line ${line}: ${k}`);
  last = k;
};
run.to(f);
