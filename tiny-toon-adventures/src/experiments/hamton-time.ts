/** Hamton's scene timed: from frame 2 720, 40 carrots set, Buster walks into the alcove of section 02; every change of `$4C`, the step `$06D5`, carrots, lives, section (STATUS §9). */
import { runNear } from '../state-cache.ts';
const run = runNear(2719); run.to(2720);
const r = run.m.ram; r[0x7e1] = 40;
let last = '';
const pads: number[] = [];
for (let i = 0; i < 1600; i++) {
  const f = run.frame + 1;
  const x = r[0x61] | (r[0x62] << 8);
  const b = r[0x4c] === 8 ? (x < 1638 ? 0x80 : x > 1642 ? 0x40 : 0) : i % 20 === 0 ? 1 : 0;
  run.pads[f] = b; pads.push(b);
  run.to(f);
  const k = `$4C ${r[0x4c].toString(16)} step ${r[0x6d5].toString(16)} carrots ${r[0x7e1]} lives ${r[0x7e0]} sec ${r[0x63a].toString(16)}`;
  if (k !== last) console.log(f, k);
  last = k;
}
// run-length of the pads until the scene starts
const rl: [number, number][] = [];
for (const b of pads.slice(0, 140)) { if (rl.length && rl[rl.length - 1][1] === b) rl[rl.length - 1][0]++; else rl.push([1, b]); }
console.log(JSON.stringify(rl));
