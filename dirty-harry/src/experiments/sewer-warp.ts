/**
 * The sewer's pipes on the machine: into the sewer at camera column <col> (the street → corridor door
 * $020 turned into a sewer entry at `$DA09`, as door-visit.ts does; lit, `$06DA` = 1), then <key>
 * (up / down / left / right, `+` joins) held for <frames>, printing the camera column `$E6/$E7`, Harry's
 * column (`$CC4E`: `$E6` + (`$13` + `$06` & 15) / 16), his y `$35` and `$CA` whenever one changes — a
 * pipe's warp (`$DF96`, table 6 at bank 5 `$9BB9`) shows as the camera column jumping.
 *   node --experimental-strip-types --no-warnings src/experiments/sewer-warp.ts <col hex> "<key>:<frames>,…" [shot.png]
 */
import { writeFileSync } from 'node:fs';
import { Visit, BUTTON } from '../visit.ts';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';

const [colArg, steps = 'up:200', shot] = process.argv.slice(2);
const over = parseInt(colArg, 16);
const v = new Visit(1);
const m = v.m, r = m.ram;
let warps = 0;
m.hooks.exec = (p) => {
  if (p === 0xda09 && r[0xca] !== 2) {
    r[0xca] = 2;
    r[0] = (over + 7) & 255;
    r[1] = (over + 7) >> 8;
    r[0x6da] = 1;
  }
  if (p === 0xdff6 && m.bankAt(0xe000) >= 0) warps++;
};
// The street's door at column $020 (door-visit.ts: the camera moved so the door routine sees it, Up).
const e6 = () => r[0xe6] | (r[0xe7] << 8);
for (let t = 0; t < 40 && r[0xca] !== 2; t++) {
  let seen = -1;
  const prev = m.hooks.exec;
  m.hooks.exec = (p) => { prev?.(p); if (p === 0xd9c7) seen = r[0] | (r[1] << 8); };
  v.press(BUTTON.up, 1).wait(3);
  m.hooks.exec = prev;
  if (r[0xca] === 2 || seen < 0) continue;
  const c = (e6() + 0x20 - seen) & 0xffff;
  r[0xe6] = c & 255;
  r[0xe7] = c >> 8;
}
v.wait(400);
const X = Number(process.env.SLOT ?? 0);
const harry = () => e6() + (((r[0x13 + X] + (r[6] & 15)) & 255) >> 4);
let last = '';
const log = (f: number) => {
  const s = `cam ${e6().toString(16)} harry col ${harry().toString(16)} x ${r[0x13 + X]} y ${r[0x35 + X]} ca ${r[0xca]}`;
  if (s !== last) console.log(`${f}: ${s}`);
  last = s;
};
let f = 0;
log(f);
const before = r.slice(0, 0x800);
for (const st of steps.split(',')) {
  const [k, n] = st.split(':');
  const b = k.split('+').reduce((x, y) => x | (BUTTON as Record<string, number>)[y], 0);
  for (let i = 0; i < Number(n); i++) {
    v.press(b, 1);
    log(++f);
  }
}
console.log(`warps entered: ${warps}`);
// DIFF=1: the zero page cells the steps changed (to find Harry's slot).
if (process.env.DIFF) for (let a = 0; a < 0x100; a++) if (before[a] !== r[a]) console.log(`cell ${a.toString(16)}: ${before[a]} -> ${r[a]}`);
if (shot) writeFileSync(shot, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
