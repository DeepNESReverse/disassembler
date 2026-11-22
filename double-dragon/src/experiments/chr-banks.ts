/**
 * The background's CHR bank and the PPUCTRL background table on the lines of the play field, per
 * frame of the run: counted per area `$31` (stage `$36`), with the first frame of each combination.
 * Lines sampled: 8, 40, 120, 200.
 *   node --experimental-strip-types --no-warnings src/experiments/chr-banks.ts [from] [to]
 */
import { Run } from '../run.ts';

const [from = 0, to = 38650] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const mapper = m.nes.mapper as unknown as { chr0: number; chr1: number; ctrl: number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
const scan = ppu.scanline.bind(ppu);
const LINES = [8, 40, 120, 200];
let sample: string[] = [];
ppu.scanline = (l) => {
  if (LINES.includes(l)) {
    const bg = ppu.ctrl & 0x10 ? mapper.chr1 : mapper.chr0;
    const sp = ppu.ctrl & 0x08 ? mapper.chr1 : mapper.chr0;
    sample.push(`L${l} bg ${bg.toString(16)} sp ${sp.toString(16)}`);
  }
  scan(l);
};
const seen = new Map<string, { first: number; n: number }>();
run.to(from);
for (let f = from + 1; f <= to; f++) {
  sample = [];
  run.to(f);
  const k = `$31 ${m.ram[0x31]} $36 ${m.ram[0x36]}: ${sample.join(' | ')}`;
  const s = seen.get(k);
  if (s) s.n++;
  else seen.set(k, { first: f, n: 1 });
}
for (const [k, s] of [...seen].sort((a, b) => a[1].first - b[1].first)) console.log(`${s.first} ×${s.n}  ${k}`);
