/**
 * The side areas behind the doors of levels 1 and 2 (STATUS §11), which dragonxyk's run passes by:
 * a walk of ours through each, played on this NES from a frame of the run. In at the door the game's
 * way (Up held where `$0664` is set, STATUS §4), each pickup of the area taken (Down over it, as the
 * run takes its own), out at the area's own door. The pads are found by a search over the game
 * itself — best-first over short presses towards the next goal, places seen once (coarse cells) —
 * and kept in data/detours.json, so the walk is a fixed movie like the run.
 *   node --experimental-strip-types --no-warnings src/detours.ts [map …]   → data/detours.json
 *
 *   const run = detourRun('l1a1');  run.to(run.end);   // the machine after the walk
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadState, saveState, type State } from './machine.ts';
import { Run } from './run.ts';

const A = 1;
const B = 2;
const DOWN = 32;
const UP = 16;
const LEFT = 64;
const RIGHT = 128;

export interface Detour {
  map: string;
  /** The run's frame the walk starts after, and the pad that brings the hero to the door (0: there). */
  from: number;
  approach: number;
  /** The pickups to take in order: the slot's x and `$91` (out/levels/items.json). */
  take: { x: number; y: number }[];
  /** The way out: the door's x and `$91` & $F0 (the header's `$804B,Y`/`$8051,Y` for entry 1, `$EF09`). */
  door: { x: number; y: number };
}

export const DETOURS: Detour[] = [
  { map: 'l1a1', from: 2172, approach: 0, take: [{ x: 62, y: 216 }, { x: 318, y: 124 }], door: { x: 450, y: 0xb0 } },
  { map: 'l2a1', from: 7496, approach: LEFT, take: [{ x: 132, y: 208 }, { x: 486, y: 96 }], door: { x: 460, y: 0xb0 } },
];

const FILE = new URL('../data/detours.json', import.meta.url).pathname;
export const saved = (): Record<string, { from: number; pads: number[] }> => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {});

/**
 * Where the walks lie in the take (src/take-pack.ts): after the run's `total` frames, each walk's
 * frames `pre + 1`…`end` — from 3 s before its door (the run's own frames, for the sound to stand as
 * it would), to the area left. Take frame `at + k` is the walk's frame `pre + 1 + k`.
 */
export function detourLayout(total: number) {
  const all = saved();
  let at = total + 1;
  return DETOURS.filter((d) => all[d.map]).map((d) => {
    const w = all[d.map];
    const pre = w.from - 180;
    const end = w.from + w.pads.length;
    const l = { map: d.map, from: w.from, pads: w.pads, pre, end, at };
    at += end - pre;
    return l;
  });
}

/** A run whose pads after the detour's frame are its walk's; `end` its last frame (the area left). */
export function detourRun(map: string): Run & { start: number; end: number } {
  const w = saved()[map];
  if (!w) throw new Error(`no walk for ${map}: run src/detours.ts`);
  const run = new Run() as Run & { start: number; end: number };
  run.pads.length = w.from + 1;
  run.pads.push(...w.pads);
  run.start = w.from + 1;
  run.end = w.from + w.pads.length;
  return run;
}

/** The moves: a pad held for HOLD frames; a place is the hero at x, `$91` >> CELL. */
const CELL = Number(process.env.CELL ?? 2);
const MOVES = [RIGHT, LEFT, RIGHT | A, LEFT | A, A, RIGHT | B, LEFT | B, DOWN, 0];
const HOLD = Number(process.env.HOLD ?? 4);

function search(d: Detour) {
  const run = new Run();
  const m = run.m;
  const r = m.ram;
  run.to(d.from);
  const pads: number[] = [];
  const press = (pad: number, n: number) => {
    for (let i = 0; i < n; i++) {
      run.pads[run.frame + 1] = pad;
      pads.push(pad);
      run.to(run.frame + 1);
    }
  };
  const entry = () => r[0x1b];
  const hero = () => ({ x: (r[0x84] << 8) | r[0x77], y: r[0x91] });
  if (d.approach) for (let i = 0; i < 300 && !r[0x664]; i++) press(d.approach, 1);
  if (!r[0x664]) throw new Error(`${d.map}: not at the door`);
  press(UP, 45);
  for (let i = 0; i < 120 && r[0x1b] !== 1; i++) press(0, 1);
  if (r[0x1b] !== 1) throw new Error(`${d.map}: not in the area`);
  // Wait for the area to be shown (the hero placed, the screen faded in).
  press(0, 40);
  const goals: { name: string; at: { x: number; y: number }; done: () => boolean; finish?: () => void }[] = [];
  for (const [i, p] of d.take.entries()) {
    goals.push({
      name: `pickup ${i + 1} at ${p.x},${p.y}`,
      // The run takes a pickup with the hero's x 8-10 left of the slot's and his `$91` 40 above.
      at: { x: p.x - 9, y: p.y - 40 },
      done: () => !r[0x5b] && taken.has(i),
    });
  }
  const taken = new Set<number>();
  goals.push({ name: 'the door out', at: { x: d.door.x + 3, y: d.door.y }, done: () => r[0x664] === 1 });
  for (const [gi, g] of goals.entries()) {
    // Best-first: the open states by their distance to the goal, a coarse cell seen once.
    type Node = { s: State; pads: number[]; frame: number; dist: number; slot: number; key: string; waits: number };
    const root: Node = { s: saveState(m, true), pads: [], frame: run.frame, dist: 0, slot: r[0x5b], key: '', waits: 0 };
    const seen = new Set<string>();
    const open: Node[] = [root];
    let found: Node | null = null;
    let tried = 0;
    let best = { dist: Infinity, at: '' };
    while (open.length && !found && tried < Number(process.env.TRIES ?? 100000)) {
      open.sort((p, q) => p.dist - q.dist);
      const n = open.shift()!;
      for (const mv of MOVES) {
        loadState(m, n.s);
        run.frame = n.frame;
        const mine: number[] = [];
        let slotWas = n.slot;
        let got = false;
        for (let i = 0; i < HOLD; i++) {
          // Down over a pickup takes it; the slot freed with the hero near it is the take.
          run.pads[run.frame + 1] = mv;
          mine.push(mv);
          run.to(run.frame + 1);
          const h = hero();
          if (gi < d.take.length && slotWas && !r[0x5b] && Math.abs(h.x - g.at.x) < 24 && Math.abs(h.y - g.at.y) < 24) got = true;
          slotWas = r[0x5b];
          if (gi === d.take.length && r[0x664]) break;
        }
        tried++;
        if (r[0x1b] !== 1) continue;
        const h = hero();
        const key = `${h.x >> CELL},${h.y >> CELL},${r[0x5b]}`;
        // A hero who cannot move (held by the game, a message shown) waits: the empty pad goes on.
        const wait = mv === 0 && key === n.key && n.waits < 64 / HOLD;
        if (seen.has(key) && !wait) continue;
        seen.add(key);
        const node: Node = { s: saveState(m, true), pads: [...n.pads, ...mine], frame: run.frame, dist: Math.abs(h.x - g.at.x) + 2 * Math.abs(h.y - g.at.y), slot: r[0x5b], key, waits: wait ? n.waits + 1 : 0 };
        if (node.dist < best.dist) best = { dist: node.dist, at: `${h.x},${h.y} on frame ${run.frame}` };
        if (got) taken.add(gi);
        if (got || (gi === d.take.length && r[0x664])) {
          found = node;
          break;
        }
        open.push(node);
      }
    }
    if (!found) {
      writeFileSync(`runs/detour-seen-${d.map}-${gi}.json`, JSON.stringify([...seen]));
      console.log(`${d.map}: ${g.name} not reached (${tried} tries, ${seen.size} places; nearest ${best.at}); skipped`);
      loadState(m, root.s);
      run.frame = root.frame;
      continue;
    }
    // Replay the found pads on the real line (the state is the node's).
    loadState(m, root.s);
    run.frame = root.frame;
    for (const p of found.pads) press(p, 1);
    console.log(`${d.map}: ${g.name} on frame ${run.frame} (${tried} tries), hero ${hero().x},${hero().y}`);
  }
  if (!r[0x664]) throw new Error(`${d.map}: the door out not reached`);
  press(UP, 45);
  for (let i = 0; i < 120 && entry() !== 2; i++) press(0, 1);
  if (entry() !== 2) throw new Error(`${d.map}: did not leave`);
  console.log(`${d.map}: out on frame ${run.frame}, ${pads.length} frames`);
  return { from: d.from, pads };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2);
  const all = saved();
  for (const d of DETOURS) if (!want.length || want.includes(d.map)) all[d.map] = search(d);
  writeFileSync(FILE, JSON.stringify(all) + '\n');
}
