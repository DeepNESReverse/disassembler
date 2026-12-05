/** Frames a..b: $73/$39 after each frame and the instructions that read the pad cells $73/$74/$39/$3A. STATES=0. */
import { Run } from '../../libs/kit/src/run.ts';
const [a, b] = process.argv.slice(2, 4).map(Number);
const run = new Run();
const m = run.m;
let pc = 0;
const users = new Map<string, number>();
m.hooks.exec = (p) => {
  pc = p;
};
run.to(a - 1);
const cells = [0x73, 0x74, 0x39, 0x3a];
m.hooks.read = (ad) => {
  if (cells.includes(ad)) users.set(pc.toString(16) + ' reads ' + ad.toString(16), run.frame);
};
for (let f = a; f <= b; f++) {
  run.to(f);
  console.log(`f${f} pad=${run.pads[f].toString(16)} $73=${m.ram[0x73].toString(16)} $39=${m.ram[0x39].toString(16)}`);
}
console.log([...users].map(([k, f]) => `${k} @${f}`).join('; '));
