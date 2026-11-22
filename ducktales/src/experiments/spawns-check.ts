/**
 * The decoded lists (src/objects.ts) against the run: each time the spawner fills a slot (`$AFBD`,
 * bank 6, the entry in Y's place `$07F0,X`), the slot's x (`$0730/$0720`), y (`$0740`), picture
 * (`$0620`) and handler (`$0710`) are compared with the entry's and its kind's record.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns-check.ts
 */
import { Run } from '../run.ts';
import { spawns } from '../objects.ts';
import { LEVELS } from '../level.ts';

const lists = Array.from({ length: LEVELS }, (_, l) => new Map(spawns(l).map((s) => [s.i, s])));
const run = new Run();
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number };
let ok = 0;
let bad = 0;
const byLevel = new Map<number, Set<number>>();
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc !== 0xafbd || m.prgOffset(pc) !== 0x1afbd) return;
  const r = m.ram;
  const x = cpu.x;
  const l = r[0xf6];
  const e = lists[l]?.get(r[0x7f0 + x]);
  const wx = r[0x730 + x] * 256 + r[0x720 + x];
  const good = e && e.x === wx && e.y % 240 === r[0x740 + x] && e.picture === r[0x620 + x] && e.handler === r[0x710 + x];
  if (good) {
    ok++;
    if (!byLevel.has(l)) byLevel.set(l, new Set());
    byLevel.get(l)!.add(e.i);
  } else {
    bad++;
    if (bad < 10) console.log(`frame ${run.frame} level ${l} slot ${x} entry ${r[0x7f0 + x]}: slot at ${wx},${r[0x740 + x]} pic ${r[0x620 + x]} handler ${r[0x710 + x]}; list ${JSON.stringify(e)}`);
  }
};
run.to(run.pads.length - 1);
console.log(`${ok} spawns agree with the lists, ${bad} do not`);
for (const [l, s] of [...byLevel].sort((p, q) => p[0] - q[0])) console.log(`   level ${l}: ${s.size} of ${lists[l].size} entries spawned`);
