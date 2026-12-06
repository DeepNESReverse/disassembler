/**
 * Stills of a visit: level n, then a pad loop, a still every `every` frames.
 *   node --experimental-strip-types --no-warnings src/experiments/visit-stills.ts <level> <frames> <every> <dir> [pattern]
 * pattern: comma list of `<buttons>:<frames>` repeated (buttons a+b+right…), default `right:30,right+a:10,right+b:4`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';
import { BUTTON, Visit } from '../visit.ts';

const [lv, n, every, dir, pat = 'right:30,right+a:10,right+b:4'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const v = new Visit(Number(lv) as 1 | 2 | 3);
const steps = pat.split(',').map((s) => {
  const [k, f] = s.split(':');
  return [k.split('+').reduce((b, x) => b | (BUTTON as Record<string, number>)[x === 'a' || x === 'b' ? x.toUpperCase() : x], 0), Number(f)] as const;
});
const r = v.m.ram;
let f = 0;
const h = (x: number) => x.toString(16).padStart(2, '0');
v.onFrame = (m) => {
  if (f % Number(every) === 0) {
    writeFileSync(join(dir, `f${String(f).padStart(6, '0')}.png`), encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`${f}: cam ${h(r[7])}${h(r[6])} col ${h(r[0xe7])}${h(r[0xe6])} lv ${r[0x526]} ca ${r[0xca]} in ${r[0x61d]}${r[0x61e]} lim ${h(r[0x521])}${h(r[0x520])}-${h(r[0x523])}${h(r[0x522])} hp ${h(r[0x6dd])} lives ${r[0x6dc]}`);
  }
  f++;
};
while (f < Number(n)) for (const [b, k] of steps) v.press(b, k);
