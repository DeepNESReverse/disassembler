/**
 * The background's pattern table as the level's CHR list loads it (level.ts bgChr) against the PPU's
 * CHR RAM ($1000-$1FFF) on frames of the run in play: per level, how many frames had which 256-byte
 * pages different, and who wrote them.
 *   node --experimental-strip-types --no-warnings src/experiments/chr-check.ts [step 25]
 */
import { Run } from '../run.ts';
import { bgChr, inPlay, LEVEL_NAMES } from '../level.ts';

const step = Number(process.argv[2] ?? 25);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { chr: Uint8Array };
const want = [0, 1, 2, 3, 4].map(bgChr);
const out = new Map<string, number>();
let frames = new Map<number, number>();
for (let f = 100; f < run.pads.length; f += step) {
  run.to(f);
  if (!inPlay(m.ram)) continue;
  const l = m.ram[0xf6];
  frames.set(l, (frames.get(l) ?? 0) + 1);
  const pages: number[] = [];
  for (let p = 0; p < 16; p++) {
    let d = 0;
    for (let i = 0; i < 256; i++) if (ppu.chr[0x1000 + p * 256 + i] !== want[l][p * 256 + i]) d++;
    if (d) pages.push(p);
  }
  if (pages.length) {
    const k = `${LEVEL_NAMES[l]} pages ${pages.map((p) => (0x10 + p).toString(16)).join(',')}`;
    if (!out.has(k)) console.log(`first f${f}: ${k}`);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
}
for (const [l, n] of frames) console.log(`${LEVEL_NAMES[l]}: ${n} frames`);
for (const [k, n] of out) console.log(`${n} × ${k}`);
