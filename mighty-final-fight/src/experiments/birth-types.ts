/**
 * The type each object is born as (STATUS §6): a birth is a write to `$0300 + slot` that sets bit 7
 * while the RAM's bit 7 was clear; the type is the last value written to `$0320 + slot` before it (the
 * spawner `$80E4` writes the record's byte 1 there, `$813A`, then `$0300`, `$8177`). Per type: the
 * births, the writer of `$0300`, the sets `$0330` the slot then takes, the parts, the list entries.
 *   node --experimental-strip-types --no-warnings src/experiments/birth-types.ts [to]
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const to = Number(process.argv[2] ?? run.pads.length - 1);
const h = (v: number) => v.toString(16).padStart(2, '0');
const last320 = new Array(16).fill(-1);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const types = new Map<number, { births: number; pcs: Set<string>; sets: Set<number>; parts: Set<number>; entries: Set<number>; first: number }>();
const live = new Array(16).fill(-1);
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x320 && a < 0x330) last320[a - 0x320] = v;
  if (a >= 0x300 && a < 0x310 && v & 0x80 && !(m.ram[a] & 0x80)) {
    const s = a - 0x300;
    const t = last320[s];
    if (!types.has(t)) types.set(t, { births: 0, pcs: new Set(), sets: new Set(), parts: new Set(), entries: new Set(), first: run.frame + 1 });
    const e = types.get(t)!;
    e.births++;
    e.pcs.add(`$${pc.toString(16)}`);
    e.parts.add(m.ram[0x67]);
    e.entries.add(m.ram[0x480 + s]);
    live[s] = t;
  }
};
for (let f = run.frame + 1; f <= to; f++) {
  run.to(f);
  for (let s = 0; s < 16; s++) {
    if (!(m.ram[0x300 + s] & 0x80)) live[s] = -1;
    else if (live[s] >= 0) types.get(live[s])!.sets.add(m.ram[0x330 + s]);
  }
}
for (const [t, e] of [...types].sort((a, b) => a[0] - b[0])) {
  console.log(`type ${h(t)}: ${e.births} births (from ${[...e.pcs].join(' ')}), sets ${[...e.sets].map(h).join(' ')}, parts ${[...e.parts].join(',')}, entries ${[...e.entries].map(h).join(' ')}, first ${e.first}`);
}
