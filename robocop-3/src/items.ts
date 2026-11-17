/**
 * The pickups on the maps (STATUS §10): the list entries of kinds $21-$27 but the platform $24 —
 * they go to slot 11 (src/objects.ts) — with where each lies on its map and the frame the run takes
 * it → out/levels/items.json.
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * A pickup is spawned by its entry (`$DFC7` names the entry, `$E077` the slot's place). It is taken
 * when its slot is freed (`$50,X` = 0) by its own handler while on the screen; the drawer frees a
 * slot it finds off the screen (`$F41F`), which is not a take. Each take is logged with the cells it
 * changes on that frame and the hero's place. The picture is the kind's (src/objects-table.ts, run
 * first: out/levels/kind-boxes.json) at its place from the slot: the slot's x as the run spawned it,
 * the list's for one the run never spawns (up to 7 px less: src/objects.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { LEVELS } from './maps.ts';
import { objectsOf, type Placed } from './objects.ts';
import { prg } from './level.ts';
import { FIELD_TOP } from './take-pack-layout.ts';
import { detourLayout } from './detours.ts';
import { loadState, saveState, type State } from './machine.ts';

export const PICKUPS = new Set([0x21, 0x22, 0x23, 0x25, 0x26, 0x27]);

export interface Item {
  map: string;
  at: number;
  kind: number;
  /** The slot's x and `$91` as the list puts it (x up to 7 px more in the game: src/objects.ts), then as the run had it. */
  x: number;
  y: number;
  /** The picture on the map: src/objects-table.ts's kinds/<kind>.png with its top-left here. */
  left: number;
  top: number;
  /** The take's frame it is taken on (src/take-pack.ts: our walks' frames after the run's) and its order in the run; `walk` for one our walk through a side area takes (src/detours.ts). */
  taken: number | null;
  n: number | null;
  walk?: boolean;
}

/** The slot's top on the map: `$91` + `$31` - 8 on the screen (`$F429`; `$31` the header's `$8039`), the field from line 59. */
const topOf = (map: string, y: number) => y + prg[(Number(map[1]) - 1) * 0x4000 + 0x39 + Number(map[3])] - 8 - FIELD_TOP;

const items: Item[] = [];
const byAt = new Map<number, Item>();
for (const l of LEVELS)
  for (const p of objectsOf(Number(l.id[1]), Number(l.id[3])) as Placed[])
    if (PICKUPS.has(p.kind)) {
      const it: Item = { map: l.id, at: p.at, kind: p.kind, x: p.x, y: p.y, left: 0, top: 0, taken: null, n: null };
      items.push(it);
      byAt.set(p.at, it);
    }

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const m = run.m;
  let at = -1;
  /** The entry each slot was last filled from, and its place then. */
  const from = new Map<number, { at: number; x: number; y: number }>();
  let freedOff = false;
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    const r = m.ram;
    if (p === 0xdfc7) at = m.prgOffset(r[0x0c] | (r[0x0d] << 8));
    else if (p === 0xe077 && at >= 0) {
      const x = m.cpu.x;
      from.set(x, { at, x: (r[0x84 + x] << 8) | r[0x77 + x], y: r[0x91 + x] });
      // Where the run spawns a pickup, its x is the slot's (the list's is up to 7 px less).
      const it = byAt.get(at);
      if (it) it.x = from.get(x)!.x;
      at = -1;
    } else if (p === 0xe08f) at = -1;
    else if (p === 0xf41f) freedOff = true;
  };
  let taken = 0;
  let prev = new Uint8Array(0x800);
  const total = run.pads.length;
  const detours = detourLayout(total);
  const tasPads = run.pads.slice();
  const pres = new Map<number, State>();
  /**
   * Run frame f as take frame t: a pickup's slot freed on the screen is a take — not one freed by
   * a load of the level (leaving a side area: the level `$03` or the entry `$1B` changes).
   */
  const step = (f: number, t: number, walk: boolean) => {
    const before = m.ram[0x5b] ? from.get(11) : undefined;
    const kind = m.ram[0xc3];
    const area = (m.ram[0x03] << 8) | m.ram[0x1b];
    freedOff = false;
    prev = m.ram.slice(0, 0x800);
    run.to(f);
    const r = m.ram;
    if (!before || r[0x5b] || freedOff || ((r[0x03] << 8) | r[0x1b]) !== area) return;
    const it = byAt.get(before.at);
    if (!it) return;
    it.taken = t;
    if (walk) it.walk = true;
    else it.n = ++taken;
    const hero = (r[0x84] << 8) | r[0x77];
    const changed: string[] = [];
    for (let a = 0; a < 0x800; a++) {
      if (a >= 0x100 && a < 0x300) continue;
      if (prev[a] !== r[a] && [0x5b, 0xc3].indexOf(a) < 0 && a >= 0x0300 && a < 0x0700) changed.push(`${a.toString(16)}:${prev[a].toString(16)}→${r[a].toString(16)}`);
    }
    console.log(`${f}${walk ? ` (our walk, take ${t})` : ''} ${it.map} kind $${kind.toString(16)} #${it.n} at ${it.x},${it.y} (slot ${before.x},${before.y}); hero ${hero},${r[0x91]}; ${changed.slice(0, 14).join(' ')}`);
  };
  for (let f = 790; f < total; f++) {
    step(f, f, false);
    // The machine after frame f: a walk goes on from its pre frame.
    if (detours.some((d) => d.pre === f)) pres.set(f, saveState(m));
  }
  for (const d of detours) {
    loadState(m, pres.get(d.pre)!);
    run.frame = d.pre;
    run.pads.splice(0, run.pads.length, ...tasPads.slice(0, d.from + 1), ...d.pads);
    from.clear();
    for (let f = d.pre + 1; f <= d.end; f++) step(f, d.at + f - d.pre - 1, true);
  }
  const boxes = JSON.parse(readFileSync('out/levels/kind-boxes.json', 'utf8'));
  for (const it of items) {
    const b = boxes[it.kind];
    it.left = it.x + b.ox;
    it.top = topOf(it.map, it.y) + b.oy;
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/items.json', JSON.stringify({ items: items.map((it) => ({ ...it, img: boxes[it.kind].img, w: boxes[it.kind].w, h: boxes[it.kind].h })) }, null, 1) + '\n');
  console.log(`${items.length} pickups on the maps, ${taken} taken by the run, ${items.filter((it) => it.walk).length} by our walks`);
}
