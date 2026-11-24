/**
 * Falling off area $16's clouds (stage 4): the TAS never falls, so it never sees area $17 (the leg).
 * `$DB37`: Jackie's `$0620` at or past `$BE` (off the bottom), and in area $16 with life `$0702` left
 * the area goes up to $17 (`$DB8E INC $C5`), with none it is a death (`$CFD5` with 6); falling out of
 * $17 takes it back down to $16 (`$DB6B DEC $C5`). From movie frame `from` (in $16) Jackie is put
 * past the bottom, then the pads given (`n:buttons,…`, as hack-try.ts; none after); per `every`
 * frames the area, Jackie's place and life, the camera, the game mode; pictures to runs/fall/.
 *   node --experimental-strip-types --no-warnings src/experiments/fall-try.ts <from> <frames> [--every n] [--pads n:b,…] [--stay]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { runNear } from '../state-cache.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const from = Number(args[0]), count = Number(args[1]);
const every = Number(opt('--every') ?? 10);
const pads: number[] = [];
for (const part of (opt('--pads') ?? '').split(',').filter(Boolean)) {
  const [n, b] = part.split(':').map(Number);
  for (let i = 0; i < n; i++) pads.push(b);
}
const run = runNear(from);
run.to(from);
const m = run.m as unknown as { ram: Uint8Array; frame(b?: number): void; ppu: { pixels: Uint8Array } };
const r = m.ram;
const h2 = (n: number) => n.toString(16).padStart(2, '0');
console.log(`from ${from}: area $${h2(r[0xc5])} life ${r[0x702]} jackie ${r[0x610]},${r[0x620]} $BE ${r[0xbe]}`);
// `--stay`: no drop, the game left to go on (e.g. past the movie's end: the ending).
if (!args.includes('--stay')) r[0x620] = Math.max(r[0xbe], r[0x620]);
const dir = process.env.DIR ?? 'runs/fall';
mkdirSync(dir, { recursive: true });
let lastArea = r[0xc5];
for (let i = 1; i <= count; i++) {
  m.frame(pads[i - 1] ?? 0);
  const changed = r[0xc5] !== lastArea;
  lastArea = r[0xc5];
  if (i % every === 0 || changed) {
    console.log(`+${i}: area $${h2(r[0xc5])} $71 ${h2(r[0x71])} life ${r[0x702]} lives ${r[0x5c]} jackie ${r[0x610]},${r[0x620]} state ${h2(r[0x600])} cam ${r[0x7a]}:${r[0x5f]} / ${r[0x7b]}:${r[0x63]}${changed ? ' ← area' : ''}`);
    writeFileSync(`${dir}/f-${String(i).padStart(4, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
