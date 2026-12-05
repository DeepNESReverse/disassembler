/**
 * Which RAM cell tells play from the screens between chapters (the title, the chapter cards, "NOT BAD
 * BUT…", the band screen)? Every cell whose values on play frames (sampled) and on the frames those
 * screens are on (the background on) never meet.
 *   node --experimental-strip-types --no-warnings src/experiments/play-cell.ts
 * The stretches are this run's (STATUS §4, `$37` and the picture by frame).
 */
import { Run } from '../../libs/kit/src/run.ts';

const play: [number, number][] = [[130, 1698], [1812, 3071], [3145, 5420], [5486, 8476], [8592, 13179]];
const screens: [number, number][] = [[21, 39], [49, 50], [56, 57], [1720, 1722], [1729, 1730], [3093, 3095], [3103, 3104], [5442, 5444], [5452, 5453], [8498, 8500], [8507, 8508], [13201, 13208]];
const run = new Run();
const m = run.m;
const frames = [...play.flatMap(([a, b]) => Array.from({ length: Math.floor((b - a) / 7) + 1 }, (_, i) => ({ f: a + i * 7, play: true }))), ...screens.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => ({ f: a + i, play: false })))].sort((p, q) => p.f - q.f);
const inPlay = Array.from({ length: 0x800 }, () => new Set<number>());
const outside = Array.from({ length: 0x800 }, () => new Set<number>());
for (const { f, play: p } of frames) {
  run.to(f);
  for (let a = 0; a < 0x800; a++) (p ? inPlay : outside)[a].add(m.ram[a]);
}
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  const both = [...inPlay[a]].some((v) => outside[a].has(v));
  if (!both && inPlay[a].size <= 4) console.log(`$${a.toString(16).padStart(4, '0')} play ${[...inPlay[a]].map((v) => v.toString(16)).join(',')} | screens ${[...outside[a]].map((v) => v.toString(16)).join(',')}`);
}
