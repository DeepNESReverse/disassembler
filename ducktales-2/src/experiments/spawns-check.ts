/**
 * The decoded lists (src/objects.ts) against the run: each time the spawner has filled a slot from a
 * list (`$F4BC`, X the slot, `$06` the entry's index, `$09` the list's room row, `$F430`),
 * the slot's kind (`$03FE,X`), x (`$04BE:$04AE`) and y (`$04EE:$04DE`) are compared with the entry's.
 * Also: every room row the camera rests on in each level (so the lists never reached are known).
 *   node --experimental-strip-types --no-warnings src/experiments/spawns-check.ts
 */
import { Run } from '../run.ts';
import { spawns } from '../objects.ts';
import { LEVELS, inPlay } from '../level.ts';

const lists = Array.from({ length: LEVELS }, (_, l) => new Map(spawns(l).map((s) => [`${s.row}.${s.i}`, s])));
const run = new Run();
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number };
let ok = 0;
let bad = 0;
const byLevel = new Map<number, Set<string>>();
const rows = new Map<number, Set<number>>();
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc !== 0xf4bc) return;
  const r = m.ram;
  const x = cpu.x;
  const l = r[0xc8];
  const key = `${r[0x09]}.${r[0x06]}`;
  const e = lists[l]?.get(key);
  const wx = r[0x4be + x] * 256 + r[0x4ae + x];
  const wy = r[0x4ee + x] * 256 + r[0x4de + x];
  const good = e && e.kind === r[0x3fe + x] && e.x === wx && e.y === wy;
  if (good) {
    ok++;
    if (!byLevel.has(l)) byLevel.set(l, new Set());
    byLevel.get(l)!.add(key);
  } else {
    bad++;
    if (bad < 20) console.log(`frame ${run.frame + 1} level ${l} entry ${key}: slot kind ${r[0x3fe + x].toString(16)} at ${wx},${wy}; list ${e ? `${e.kind.toString(16)} at ${e.x},${e.y}` : 'none'}`);
  }
};
for (let f = 1; f < run.pads.length; f++) {
  run.to(f);
  if (!inPlay(m.ram)) continue;
  const l = m.ram[0xc8];
  if (!rows.has(l)) rows.set(l, new Set());
  rows.get(l)!.add(m.ram[0x1b]);
}
console.log(`${ok} spawns match their entry, ${bad} do not`);
for (const [l, s] of [...byLevel].sort((a, b) => a[0] - b[0]))
  console.log(`  level ${l}: ${s.size} of ${lists[l].size} entries spawned; camera rows ${[...rows.get(l)!].sort().join(' ')}`);
