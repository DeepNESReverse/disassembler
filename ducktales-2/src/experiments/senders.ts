/**
 * Who sends what: every time a slot is filled (`$F356 STA $03FE,X`, the kind in Y) the sender — the
 * slot in `$B1` when it happens inside the object loop `$F259-$F29A`, else the spawner (`$F4B7`)
 * or Scrooge's code (any other caller) — and the new slot's sub-type `$040E,X` a frame later, over
 * the whole run.
 *   node --experimental-strip-types --no-warnings src/experiments/senders.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number; y: number; s: number };
let inLoop = false;
const pairs = new Map<string, { n: number; first: number; subs: Set<number> }>();
const watch: { slot: number; key: string; at: number }[] = [];
const hx = (v: number) => v.toString(16).padStart(2, '0');
m.hooks.exec = (p) => {
  if (p === 0xf259) inLoop = true;
  else if (p === 0xf29a) inLoop = false;
  else if (p === 0xf356) {
    const sp = cpu.s;
    const ret = (m.ram[0x100 + ((sp + 1) & 255)] | (m.ram[0x100 + ((sp + 2) & 255)] << 8)) + 1;
    const from = ret === 0xf4ba ? 'list' : inLoop ? `kind ${hx(m.ram[0x3fe + m.ram[0xb1]])}` : `code $${ret.toString(16)}`;
    const key = `${from} -> ${hx(cpu.y)}`;
    const v = pairs.get(key) ?? { n: 0, first: run.frame + 1, subs: new Set() };
    v.n++;
    pairs.set(key, v);
    watch.push({ slot: cpu.x, key, at: run.frame + 2 });
  }
};
for (let f = 1; f < run.pads.length; f++) {
  run.to(f);
  for (const w of watch.filter((w) => w.at === f)) pairs.get(w.key)!.subs.add(m.ram[0x40e + w.slot]);
}
for (const [k, v] of [...pairs].filter(([k]) => !k.startsWith('list')).sort())
  console.log(`${k}: ×${v.n} from frame ${v.first}, sub-types ${[...v.subs].map(hx).join(' ')}`);
