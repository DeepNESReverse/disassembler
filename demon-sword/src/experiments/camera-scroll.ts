/**
 * The RAM camera against the scroll the field was drawn with: per frame `$25:$23`, `$28:$26`, and
 * the PPU's x/y on a field line (machine lineX/lineY).
 *   node --experimental-strip-types --no-warnings src/experiments/camera-scroll.ts <from> <to> [every]
 */
import { Run } from '../../libs/kit/src/run.ts';
const [from, to, every = 1] = process.argv.slice(2).map(Number);
const run = new Run();
for (let f = from; f <= to; f += every) {
  run.to(f);
  const m = run.m, r = m.ram;
  const cx = r[0x25] * 256 + r[0x23], cy = r[0x28] * 240 + r[0x26];
  console.log(f, 'cam', cx, cy, 'mod', cx & 511, cy % 240, 'scroll', m.lineX[16], m.lineY[16], 'd', ((m.lineX[16] - cx) % 512 + 512) % 512, ((m.lineY[16] - 16 - (cy % 240)) % 240 + 240) % 240);
}
