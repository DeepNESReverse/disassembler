/**
 * The scenes the clips need, tried before they are drawn (STATUS §6): the timer put near its end
 * (TIMES UP), the POWER gauge put low with the power used. Cells per 20 frames and pictures
 * out/hacks-work/scene-<name>-<f>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/scenes-probe.ts
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { A, Trials, U } from './trials.ts';
import { encode } from '../../libs/kit/src/game-genie.ts';

const t = new Trials([4700]);
const r = t.r;
const h = (v: number) => v.toString(16).padStart(2, '0');
const scenes: [string, Parameters<Trials['trial']>[0], Parameters<Trials['trial']>[4], number[]][] = [
  ['timesup', null, { poke: { 0x7fe: 0xff, 0x7ff: 0xf5 } }, [4800, 4880, 4900, 4950, 5000]],
  ['timesup-gg', { gg: 'SZUIISVK' }, { poke: { 0x7fe: 0xff, 0x7ff: 0xf5 } }, [4900]],
  ['hedstrom', { gg: 'XTUIISVK' }, {}, [4760, 4900, 5000]],
  ['power', null, { poke: { 0x9c: 0x40 }, pads: () => U | A }, [4720, 4800, 4900, 5000]],
  ['power-gg', { gg: encode({ address: 0xd390, value: 0x24, compare: 0x85 }) }, { poke: { 0x9c: 0x40 }, pads: () => U | A }, [4900]],
];
for (const [name, set, opts, shots] of scenes) {
  const line: string[] = [];
  t.trial(set, 4700, 300, (f) => {
    if (f % 20 === 0) line.push(`${f}:${h(r[0x7fe])}${h(r[0x7ff])}/${h(r[0xeb])}/${h(r[0x9c])}/${h(r[0x80])}`);
    if (shots.includes(f)) writeFileSync(`out/hacks-work/scene-${name}-${f}.png`, encodePng(t.m.ppu.pixels.subarray(0, 256 * 240), 256, 240, 1));
  }, opts);
  console.log(`${name} (timer/HEALTH/POWER/area): ${line.join(' ')}`);
}
