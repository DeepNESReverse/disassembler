// How each area of the run scrolls: per area (`$A6`), the field's scroll on a line below the status
// bar (line 120: x in the 512-wide nametable plane, y the PPU's), its spread over the area's frames,
// whether it ever moves vertically, and the column counters `$59`; plus one still per area
// (`out/areas/a<n>.png`, the area's middle frame).
//   node --experimental-strip-types --no-warnings src/experiments/area-scroll.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';

mkdirSync('out/areas', { recursive: true });
const spans: { area: number; from: number; to: number }[] = [];
for (const c of readCapture()) {
  const a = c.ram[0xa6];
  const cur = spans.at(-1);
  if (!cur || cur.area !== a) spans.push({ area: a, from: c.frame, to: c.frame });
  else cur.to = c.frame;
}
const run = new Run();
const m = run.m;
const stills: Uint32Array[] = [];
for (const s of spans) {
  if (s.area === 255) continue;
  const xs = new Set<number>(), ys = new Set<number>();
  let yMoves = 0, lastY = -1, minC = 255, maxC = 0;
  const mid = (s.from + s.to) >> 1;
  for (let f = s.from; f <= s.to; f++) {
    run.to(f);
    const x = m.lineX[120], y = m.lineY[120];
    xs.add(x);
    ys.add(y);
    if (lastY >= 0 && y !== lastY) yMoves++;
    lastY = y;
    minC = Math.min(minC, m.ram[0x59]);
    maxC = Math.max(maxC, m.ram[0x59]);
    if (f === mid) {
      writeFileSync(`out/areas/a${s.area}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
      stills.push(m.ppu.pixels.slice());
    }
  }
  console.log(
    `area ${String(s.area).padStart(2)} frames ${s.from}-${s.to}: ${xs.size} x scrolls, ${ys.size} y (${[...ys].slice(0, 6).join(',')}), y changed ${yMoves}×, $59 ${minC}-${maxC}`
  );
}
// All the stills in the run's order, 6 across at half size: `out/areas/sheet.png`.
const cols = 6, w = WIDTH / 2, hh = HEIGHT / 2, W = cols * (w + 2), H = Math.ceil(stills.length / cols) * (hh + 2);
const sheet = new Uint32Array(W * H);
stills.forEach((px, i) => {
  const ox = (i % cols) * (w + 2), oy = Math.floor(i / cols) * (hh + 2);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) sheet[(oy + y) * W + ox + x] = px[y * 2 * WIDTH + x * 2];
});
writeFileSync('out/areas/sheet.png', encodePng(sheet, W, H, 1));
