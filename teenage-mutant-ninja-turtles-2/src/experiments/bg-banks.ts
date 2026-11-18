/**
 * The background's CHR banks over the run, per scene: every Nth frame, the four 1 KB slots the PPU
 * reads the background from on lines 60, 140 and 220 (top, middle and bottom of the field), with the
 * camera `$B4:$B1` they were seen at. Prints each scene's distinct slot sets with the camera range
 * and frames they were seen in (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/bg-banks.ts [step 10] [from] [to]
 */
import { Run } from '../run.ts';

const [step = 10, from = 282, to = Infinity] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
const LINES = [60, 140, 220];
const now: string[] = [];
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  scanline(l);
  const i = LINES.indexOf(l);
  if (i >= 0) {
    const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
    now[i] = [0, 1, 2, 3].map((k) => (m.nes.mapper.chrAt!(base + k * 0x400) >> 10).toString(16)).join('.');
  }
};
type E = { min: number; max: number; first: number; last: number; n: number };
const seen = new Map<string, E>();
const end = Math.min(to, run.pads.length - 1);
for (let f = from; f <= end; f += step) {
  run.to(f);
  if ((m.lineMask[140] & 0x08) === 0) continue;
  const x = m.ram[0xb4] * 256 + m.ram[0xb1];
  const key = `scene ${m.ram[0x42]}: ${now.join(' | ')}`;
  const e = seen.get(key) ?? { min: x, max: x, first: f, last: f, n: 0 };
  e.min = Math.min(e.min, x);
  e.max = Math.max(e.max, x);
  e.last = f;
  e.n++;
  seen.set(key, e);
}
for (const [k, e] of seen) console.log(`${k}  camera ${e.min}-${e.max}, frames ${e.first}-${e.last} (${e.n})`);
