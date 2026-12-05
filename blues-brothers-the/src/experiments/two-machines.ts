/**
 * Two machines on the TAS with the pads a frame earlier (early1), one with a machine option changed
 * (argv: name value, e.g. dmaCycles 513): the first frames their RAM / their lag (frames with no
 * $4016 read) differ, and lag-frame counts per 500 frames. STATES=0.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { Machine, machineOptions } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { game } from '../../libs/kit/src/game.ts';

const [k, v] = process.argv.slice(2, 4);
const last = Number(process.argv[4] ?? 9000);
const g = game();
const mk = (o: Record<string, unknown>) => {
  const r = new Run(new Machine(romFile(), machineOptions({ ...g.machine, ...o })));
  r.pads.shift();
  r.pads2.shift();
  let reads = 0;
  r.m.hooks.read = (a) => {
    if (a === 0x4016) reads++;
  };
  return { r, step(f: number) { reads = 0; r.to(f); return reads > 0; } };
};
const A = mk({});
const B = mk({ [k]: v === 'false' ? false : v === 'true' ? true : v === 'line' ? v : Number(v) });
let firstRam = -1;
let firstLag = -1;
const lagA: number[] = [];
const lagB: number[] = [];
for (let f = 0; f <= last; f++) {
  const ra = A.step(f);
  const rb = B.step(f);
  const bin = Math.floor(f / 500);
  lagA[bin] = (lagA[bin] ?? 0) + (ra ? 0 : 1);
  lagB[bin] = (lagB[bin] ?? 0) + (rb ? 0 : 1);
  if (firstLag < 0 && ra !== rb) firstLag = f;
  if (firstRam < 0 && f > 60) {
    const d: string[] = [];
    for (let c = 0; c < 0x800; c++) if (c >> 8 !== 1 && A.r.m.ram[c] !== B.r.m.ram[c]) d.push(c.toString(16));
    if (d.length) {
      firstRam = f;
      console.log(`first RAM difference at frame ${f}: ${d.slice(0, 16).join(' ')}`);
    }
  }
}
console.log(`first lag difference at frame ${firstLag}`);
console.log('lag frames per 500 (base):', lagA.join(' '));
console.log(`lag frames per 500 (${k}=${v}):`, lagB.join(' '));
