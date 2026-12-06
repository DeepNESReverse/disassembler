/**
 * The RAM after every frame (and lines 16/200's nametable x, y into <out>.scroll.json) of our pad script, from..to, into one file (2 KB a frame) for a quick
 * look elsewhere (python), with stills every `--every` frames.
 *   node --experimental-strip-types --no-warnings src/experiments/ram-dump.ts <from> <to> <out.bin> [--every 60 --stills dir] [--pin 6dd=50,…]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';

const a = process.argv.slice(2);
const opt = (k: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
const [from, to] = [Number(a[0]), Number(a[1])];
const out = a[2];
const every = Number(opt('--every') ?? 0);
const stills = opt('--stills');
const run = new Run();
for (const p of (opt('--pin') ?? '').split(',').filter(Boolean)) {
  const [c, v] = p.split('=');
  run.m.pins.set(parseInt(c, 16), parseInt(v, 16));
}
if (stills) mkdirSync(stills, { recursive: true });
const buf = new Uint8Array((to - from + 1) * 2048);
const scroll: number[][] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  buf.set(run.m.ram.subarray(0, 2048), (f - from) * 2048);
  scroll.push([f, run.m.lineX[16], run.m.lineY[16], run.m.lineX[200], run.m.lineY[200]]);
  if (stills && every && f % every === 0) writeFileSync(join(stills, `f${String(f).padStart(6, '0')}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
writeFileSync(out, buf);
writeFileSync(out.replace(/\.bin$/, '.scroll.json'), JSON.stringify(scroll));
console.log(`${out}: frames ${from}-${to}`);
