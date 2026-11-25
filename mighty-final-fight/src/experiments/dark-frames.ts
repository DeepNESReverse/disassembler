/**
 * The frames the maps' page shows dark (camera.ts `inField` false, STATUS §5) and what the game shows
 * on them: each stretch of such frames with its round cell `$67`, `$98`, rendering and the palette, and
 * a picture every 20 frames of those that are not all one colour.
 *   node --experimental-strip-types --no-warnings src/experiments/dark-frames.ts [out dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { inField } from '../camera.ts';

const dir = process.argv[2] ?? 'runs/dark';
mkdirSync(dir, { recursive: true });
const run = new Run();
const m = run.m;
const total = run.pads.length;
type Stretch = { from: number; to: number; parts: Set<number>; card: number; blank: number; drawn: number };
const stretches: Stretch[] = [];
let cur: Stretch | null = null;
for (let f = 1; f <= total; f++) {
  run.to(f);
  if (f < 480 || inField(m)) {
    cur = null;
    continue;
  }
  if (!cur) stretches.push((cur = { from: f, to: f, parts: new Set(), card: 0, blank: 0, drawn: 0 }));
  cur.to = f;
  cur.parts.add(m.ram[0x67]);
  if (m.ram[0x98] === 0xff) cur.card++;
  const px = m.ppu.pixels.subarray(0, WIDTH * HEIGHT);
  const one = px.every((v) => v === px[0]);
  if (one) cur.blank++;
  else {
    cur.drawn++;
    if ((f - cur.from) % 20 === 0) writeFileSync(join(dir, `${String(f).padStart(5, '0')}.png`), encodePng(px, WIDTH, HEIGHT, 1));
  }
}
for (const s of stretches)
  console.log(
    `${s.from}-${s.to} (${s.to - s.from + 1}): parts ${[...s.parts].map((p) => p.toString(16)).join(',')}, card ${s.card}, one colour ${s.blank}, drawn ${s.drawn}`,
  );
