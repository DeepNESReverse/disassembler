/**
 * The placed monsters' list (`$98C2`, PRG bank 8: src/objects.ts `placedList`) against the game:
 * each listed area loaded by the game itself — the TAS's street exit at movie frame 1305 (C Street → 6th Ave) with `$80`
 * replaced by the area the moment the exit writes it (as forced-load.ts) — and, `after` frames on,
 * every slot of the area compared with the list's entries for it (slot, kind, x, `$06A0`, the area
 * `$03C0`). Also prints which code wrote each slot's kind (the spawner's PC).
 *   node --experimental-strip-types --no-warnings src/experiments/placed-check.ts [area hex …] [--at 1290] [--after 40]
 * Result (2026-12-05): see STATUS §5.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { placedList } from '../objects.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const at = opt('--at', 1290);
const after = opt('--after', 40);
const list = placedList();
const asked = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')).map((a) => parseInt(a, 16));
const areas = asked.length ? asked : [...new Set(list.map((e) => e.area))];
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');

const run = new Run();
run.to(at);
const m = run.m;
const state = saveState(m);
let good = 0, all = 0;
for (const id of areas) {
  loadState(m, state);
  run.frame = at;
  let hit = 0, loadedAt = -1;
  const was = m.ram[0x80];
  const writer = new Map<number, string>();
  m.hooks.exec = () => {
    if (!hit && m.ram[0x80] !== was) {
      m.ram[0x80] = id;
      hit++;
    }
  };
  m.hooks.write = (a, v) => {
    if (a >= 0x601 && a < 0x610 && v && hit) {
      if (!writer.has(a - 0x600)) writer.set(a - 0x600, `$${h(m.cpu.pc, 4)}`);
      if (loadedAt < 0) loadedAt = run.frame + 1;
    }
  };
  // Play until the first object is made in the new area, then `after` frames more (unmoved yet?).
  let f = at;
  while (loadedAt < 0 && f < at + 400) run.to(++f);
  const first = new Map<number, { kind: number; x: number; y: number; area: number }>();
  const snap = () => {
    const r = m.ram;
    for (let s = 1; s < 16; s++)
      if (r[0x600 + s] && !first.has(s)) first.set(s, { kind: r[0x600 + s] & 0x1f, x: r[0x620 + s] | (r[0x640 + s] << 8), y: r[0x6a0 + s], area: r[0x3c0 + s] });
  };
  snap();
  for (let k = 0; k < after; k++) run.to(++f), snap();
  m.hooks.exec = undefined;
  m.hooks.write = undefined;
  const want = list.filter((e) => e.area === id);
  const lines: string[] = [];
  let ok = 0;
  for (const e of want) {
    const g = first.get(e.slot);
    const same = g && g.kind === e.kind && g.x === e.x && g.y === e.y && g.area === id;
    if (same) ok++;
    lines.push(`  slot ${h(e.slot)} kind ${h(e.kind)} x ${e.x} y ${e.y}: ${g ? `game kind ${h(g.kind)} x ${g.x} y ${g.y} area ${h(g.area)} by ${writer.get(e.slot)}` : 'nothing'} ${same ? 'same' : 'DIFFERENT'}`);
  }
  const extra = [...first].filter(([s]) => !want.some((e) => e.slot === s)).map(([s, g]) => `slot ${h(s)} kind ${h(g.kind)} by ${writer.get(s)}`);
  all += want.length;
  good += ok;
  console.log(`area ${h(id)}${hit ? '' : ' (not loaded)'} first object at frame ${loadedAt}: ${ok} of ${want.length} as listed${extra.length ? '; also ' + extra.join(', ') : ''}`);
  for (const l of lines) console.log(l);
}
console.log(`${good} of ${all} entries made by the game as the list says`);
