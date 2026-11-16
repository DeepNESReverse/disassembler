/**
 * The T-800's own cheats tried (STATUS §28), each against the game without it, from the truck stop
 * (the run to its frame, then pads of the test's own):
 *   health — standing still from 2 478 for 600 frames (the biker runs him down): his health `$071B`;
 *   lives  — standing still from 2 478 until he has died and come back: his lives `$071C`;
 *   walk   — right for 60 frames from 1 700, then left for 60: how far he went each way (`$0427`);
 *   jump   — A from 1 700, nothing else: the highest he rose (`$0447`) and the frames in the air;
 *   far    — A and right from 1 700: how far across one jump took him;
 *   punch  — fists (no gun), B every 12 frames facing the thugs from 1 640: each thug's health.
 *   node --experimental-strip-types --no-warnings src/experiments/body-try.ts
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const R = 128, L = 64, A = 1, B = 2;
function play(from: number, pads: [number, number][], sets: string[], frames: number, each: (run: Run, f: number) => void) {
  const run = new Run();
  let f = from;
  for (const [n, b] of pads) for (let i = 0; i < n; i++) run.pads[f++] = b;
  for (let i = 0; i < 4000; i++) run.pads[f + i] = 0;
  run.to(from);
  gameGenie(run.m, sets.flatMap((s) => SETS[s]));
  for (let g = from + 1; g <= from + frames; g++) {
    run.to(g);
    each(run, g);
  }
}
const x = (r: Run) => r.m.ram[0x427] | (r.m.ram[0x428] << 8);

for (const sets of [[], ['immortal']]) {
  let low = 99;
  play(2478, [], sets, 600, (r) => (low = Math.min(low, r.m.ram[0x71b])));
  console.log(`health [${sets}]: lowest ${low} of 56`);
}
for (const sets of [[], ['lives']]) {
  const seen: number[] = [];
  play(2478, [], sets, 800, (r) => { if (seen.at(-1) !== r.m.ram[0x71c]) seen.push(r.m.ram[0x71c]); });
  console.log(`lives [${sets}]: ${seen.join(' → ')}`);
}
for (const sets of [[], ['walk']]) {
  let x0 = 0, x1 = 0, x2 = 0;
  play(1700, [[60, R], [60, L]], sets, 121, (r, g) => { if (g === 1701) x0 = x(r); if (g === 1760) x1 = x(r); if (g === 1820) x2 = x(r); });
  console.log(`walk [${sets}]: right ${x1 - x0} px in 59 frames, left ${x1 - x2} px in 60`);
}
for (const sets of [[], ['jumpHigh']]) {
  let top = 999, air = 0, y0 = 0;
  play(1700, [[12, A]], sets, 90, (r, g) => { const y = r.m.ram[0x447]; if (g === 1701) y0 = y; top = Math.min(top, y); if (r.m.ram[0xe8] === 2) air++; });
  console.log(`jump height [${sets}]: up ${y0 - top} px, ${air} frames in the air`);
}
for (const sets of [[], ['jumpFar']]) {
  let x0 = 0, x1 = 0, air = 0;
  play(1700, [[12, A | R], [80, R]], sets, 92, (r, g) => { if (g === 1701) x0 = x(r); if (r.m.ram[0xe8] === 2) (air++, (x1 = x(r))); });
  console.log(`jump far [${sets}]: ${x1 - x0} px across in ${air} frames in the air`);
}
for (const sets of [[], ['punch']]) {
  const ev: string[] = [];
  const last = new Map<number, string>();
  play(1640, [[2, R], ...Array.from({ length: 30 }, () => [[2, B], [10, 0]] as [number, number][]).flat()], sets, 360, (r, g) => {
    for (let s = 2; s < 32; s += 2) {
      const k = r.m.ram[0x547 + s];
      if (k !== 0x0b && k !== 0x0d) continue;
      const v = `${k.toString(16)} hp ${r.m.ram[0x4e7 + s]} st ${(r.m.ram[0x5a8 + s] & 0x7f).toString(16)}`;
      if (last.get(s) !== v && /st (8|c)$/.test(v)) ev.push(`${g} ${v}`);
      last.set(s, v);
    }
  });
  console.log(`punch [${sets}]: ${ev.join('; ') || 'no thug down'}`);
}
