/**
 * The run of our pad script (fceux/own-sky-shark.fm2) on the headless NES with the plane kept alive
 * (`$00BE` held at `$80`: the hit routine `$8FF3` returns at once, STATUS §2), no buttons after the
 * Start: which cells change seldom (the stage, the lives, the stage's phase), with every value and
 * the frame; and a still every `--every` frames in runs/stage-cells/.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stage-cells.ts [max changes 12] [--min 1] [--from 30] [--to 20000] [--every 600] [--no-pin]
 *
 * The stack page and the sprite page `$0100-$02FF` are left out.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const max = Number(positional()[0] ?? 12);
const min = Number(opt('min') ?? 1);
const from = Number(opt('from') ?? 30);
const to = Number(opt('to') ?? 20000);
const every = Number(opt('every') ?? 600);
const run = new Run();
if (!process.argv.includes('--no-pin')) run.m.pins.set(0xbe, 0x80);
run.to(from);
const dir = 'runs/stage-cells';
mkdirSync(dir, { recursive: true });
const prev = run.m.ram.slice();
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  for (let a = 0; a < 0x800; a++)
    if (r[a] !== prev[a]) {
      if (changes[a].length <= max) changes[a].push({ f, v: r[a] });
      prev[a] = r[a];
    }
  if (every && f % every === 0) writeFileSync(`${dir}/${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x300) continue;
  const c = changes[a];
  if (c.length < min || c.length > max) continue;
  console.log(`$${h(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${h(x.v)}`).join(' ')}`);
}
console.log(`played ${from} to ${to}, $BE ${run.m.pins.has(0xbe) ? 'held at $80' : 'free'}`);
