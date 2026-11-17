/**
 * Every object the run makes: the spawner `$E76F` (reached from `$E737` and its siblings, which pick a
 * free slot 5-14 by `$83,X` = 0) reads its arguments inline after the caller's JSR: x (2 bytes; $FFFF:
 * beside the camera), y, then `$83,X` (the kind: non-zero while the slot lives), `$060E,X`/`$05F0,X`,
 * `$05FF,X`, `$05E1,X`, `$0659,X`. Here each spawn is logged with its kind, the PRG offset of its
 * arguments (the place in the cartridge that made it), the slot, the map, the place it starts at
 * (x `$061D,X`/`$062C,X`, y `$063B,X`/`$064A,X`) and the frame its slot is freed.
 *   node --experimental-strip-types --no-warnings src/experiments/object-census.ts [from] [to]
 *   → runs/census.json, and a summary per kind
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 100);
const to = Number(process.argv[3] ?? 36286);
const run = new Run();
const m = run.m;
run.to(from);
type Spawn = { frame: number; slot: number; kind: number; site: number; args: number[]; map: number; x: number; y: number; end: number };
const spawns: Spawn[] = [];
const live = new Map<number, Spawn>();
let pending: { slot: number; site: number; args: number[] } | null = null;
m.hooks.exec = (pc) => {
  // $E7A8 stores the x high byte: by then $81/$82 point at the caller's JSR's last byte.
  if (pc === 0xe7a8 || pc === 0xe790) {
    const ptr = m.ram[0x81] | (m.ram[0x82] << 8);
    const args = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => m.peek(ptr + i));
    pending = { slot: m.cpu.x, site: m.prgOffset(ptr + 1), args };
  }
  if (pc === 0xe7de && pending) {
    const r = m.ram;
    const x = pending.slot;
    const s: Spawn = {
      frame: run.frame + 1, slot: x, kind: r[0x83 + x], site: pending.site, args: pending.args, map: r[0x6cd],
      x: r[0x61d + x] | (r[0x62c + x] << 8), y: r[0x63b + x] | (r[0x64a + x] << 8), end: -1,
    };
    const old = live.get(x);
    if (old && old.end < 0) old.end = s.frame;
    live.set(x, s);
    spawns.push(s);
    pending = null;
  }
};
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  for (const [x, s] of live) if (s.end < 0 && m.ram[0x83 + x] === 0) s.end = f;
}
mkdirSync('runs', { recursive: true });
writeFileSync('runs/census.json', JSON.stringify(spawns));
const byKind = new Map<number, Spawn[]>();
for (const s of spawns) byKind.set(s.kind, [...(byKind.get(s.kind) ?? []), s]);
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
for (const [k, l] of [...byKind].sort((p, q) => p[0] - q[0])) {
  const sites = new Set(l.map((s) => h(s.site, 5)));
  const maps = new Set(l.map((s) => h(s.map)));
  console.log(`kind ${h(k)}: ${l.length} spawns, ${sites.size} sites, maps ${[...maps].join(',')}; first f${l[0].frame} at ${l[0].x},${l[0].y} args ${l[0].args.map((v) => h(v)).join(' ')}`);
}
