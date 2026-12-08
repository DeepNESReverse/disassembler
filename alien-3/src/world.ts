/**
 * world.json — what the NES player (~/xrom-libs/player) needs to lay Alien 3's whole level under the
 * game being played: the level cell, the camera, each level's map and the prisoners on it.
 *
 *   node --experimental-strip-types --no-warnings src/world.ts
 *
 * - `$A8` is the level (STATUS §1), 0..11 → out/levels/01.png..12.png, drawn in world pixels.
 * - The camera is `$1A/$1B` X and `$1C/$1D` Y, world pixels of the screen's top left (§6, teleport.ts).
 * - The play field is the screen's lines 0-175 (§6); the status bar under it is not the world.
 * - Prisoners are type-6 objects (§14) at their X/Y, drawn with their sprite (§15, prisoners.json:
 *   at dx/dy from the object); rescued = their slot's flags `$0400 + i` = 8.
 * - The path: Randil's TAS (§20-21), the fastest known way that rescues every prisoner, without the
 *   door clip — the player's X/Y from the packed take (out/levels/take/randil.bin.gz, take-pack.ts),
 *   from the first frame they move on a level to the last before the next (the card and the tally
 *   freeze them, §21), thinned to its turns (within 2 px). The prisoners are numbered in the order it takes them (rescue-order.json, §21),
 *   and the way is cut into legs, one per prisoner: from where the run took the one before to where
 *   it takes this one, then the last leg to the exit. Where it takes one: the slot's flags turn 8
 *   some 72-90 frames after the touch (the same take, levels 1-2: the player 16-27 px from the
 *   prisoner then, 80-200 px away by the flag), so the leg ends at the way's point nearest the
 *   prisoner in the 150 frames before the flag. Each leg carries the prisoner's touch box (TOUCH), so the
 *   player moves on at the touch, not 80 frames later at the flag. The player shows one leg at a time — the first whose prisoner is not yet rescued —
 *   so a way that comes back over itself is never drawn twice.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { Level } from './level.ts';
import { loadCart } from './render.ts';

const here = resolve(import.meta.dirname, '..');
const levelsDir = resolve(here, 'out/levels');
const objects = JSON.parse(readFileSync(resolve(levelsDir, 'objects.json'), 'utf8')) as Record<string, { i: number; x: number; y: number; type: number }[]>;
const sprites = JSON.parse(readFileSync(resolve(levelsDir, 'prisoners.json'), 'utf8')) as Record<string, { dx: number; dy: number; w: number; h: number }>;
const order = JSON.parse(readFileSync(resolve(levelsDir, 'rescue-order.json'), 'utf8')) as Record<string, number[]>;

/**
 * From the packed take, per level 1-12: the player's way ([x, y, frame], X/Y as signed words) and
 * the frame each prisoner's slot flags turn 8 ({slot: frame}).
 */
function fromTake() {
  const b = gunzipSync(readFileSync(resolve(levelsDir, 'take/randil.bin.gz')));
  if (b.toString('latin1', 0, 4) !== 'A3TK') throw new Error('not a packed take');
  const frames = b.readUInt32LE(4), count = b.readUInt16LE(8);
  const cells = Array.from({ length: count }, (_, i) => b.readUInt16LE(10 + 2 * i));
  const ram = new Uint8Array(0x800);
  const out: Record<string, Record<number, number>> = {};
  const ways: Record<string, [number, number, number][]> = {};
  const word = (lo: number, hi: number) => (((ram[lo] | (ram[hi] << 8)) << 16) >> 16);
  let p = 10 + 2 * count, level = -1, last = '';
  for (let f = 0; f < frames; f++) {
    const before = ram.slice(0x400, 0x420);
    const n = b.readUInt16LE(p); p += 2;
    for (let k = 0; k < n; k++, p += 3) ram[cells[b.readUInt16LE(p)]] = b[p + 2];
    for (let i = 0; i < 32; i++) {
      if (before[i] === 8 || ram[0x400 + i] !== 8) continue;
      const level = String(ram[0xa8] + 1);
      if (!(i in (out[level] ??= {}))) out[level][i] = f;
    }
    // The way: every frame the player's X/Y change, from the first change after $A8 took its value.
    const at = `${word(0x420, 0x440)},${word(0x460, 0x480)}`;
    if (ram[0xa8] !== level) { level = ram[0xa8]; last = at; continue; }
    if (at !== last) { last = at; (ways[String(level + 1)] ??= []).push([word(0x420, 0x440), word(0x460, 0x480), f]); }
  }
  return { rescued: out, ways };
}
const { rescued, ways } = fromTake();

/** A polyline thinned to its turns: Ramer–Douglas–Peucker within `eps` px. */
function thin(points: [number, number][], eps = 2): [number, number][] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = points[a], [bx, by] = points[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let far = -1, dist = eps;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - points[i][1]) - (ax - points[i][0]) * (by - ay)) / len;
      if (d > dist) { dist = d; far = i; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/**
 * The player within this many px of a prisoner's X/Y on both axes has touched him: in the take, the
 * first frame inside the box comes 78-98 frames before the flags turn 8 (wider, 40 px, catches
 * passing by: up to 119 frames before).
 */
const TOUCH = 24;

const hex = (n: number) => '$' + n.toString(16).toUpperCase().padStart(4, '0');
const two = (n: number) => String(n).padStart(2, '0');

/**
 * Enemies and items ahead (the player's ahead.ts; STATUS §32). Enemies are the object slots in RAM — the
 * loader fills all 32 from the level's object table, a slot keeps its X/Y while asleep and the game moves
 * it once woken, on screen or off. Kinds by the type cell $04E0: 2, 7, 9, $0C aliens, 1 the egg, 8 the thing on the
 * ceiling (§33), $0D, $0E a boss and its spit. Not drawn: 3 (lifts), 6 (prisoners: marks of their own),
 * $04/$05/$0A/$0B (shots, effects). A slot’s state $0400: 0 asleep, 1 awake off screen, 3 on screen, 8 rescued, 9 killed, 10 boss killed, 11 dying.
 * Items are the level's item table (header $2A/$2B → zero page $22/$23, in the blocks bank): 16 items, X lo,
 * X hi, Y lo, Y hi, kind 16 bytes apart (B13:$B095, $B16D); X ≥ 2048 unused. Taken: bit 0 of $071B + i.
 */
const ENEMY_TYPES = [0x01, 0x02, 0x07, 0x08, 0x09, 0x0c, 0x0d, 0x0e];
/** Boxes other than the aliens' 32 × 32 (§33, kinds-found.json): the egg, the thing on the ceiling. */
const ENEMY_BOXES: Record<string, [number, number, number, number]> = { '1': [-8, -7, 16, 16], '8': [-12, 1, 24, 16] };
const ITEM_BOX = { dx: 0, dy: 1, w: 16, h: 16 };
const prg = loadCart().prg;
/**
 * The enemies' own sprites (§33's pictures, out/levels/kinds/<t type>[.a<animation>]-<level>.png, placed by
 * kinds-found.json's dx/dy from the slot's X/Y), so that beyond the screen the player draws the alien
 * itself. Which way each picture faces: kinds-facing.json — the OAM's mirror bit (attribute bit 6) of the
 * slot's sprites at the picture's frame of Randil's run (most of them). A slot faces by `$04A0` (field 6 of
 * the table): 2 drawn unmirrored, 4 mirrored (90-95 % of on-screen frames of types 2, 7, $0C; 0 either).
 */
const found = JSON.parse(readFileSync(resolve(levelsDir, 'kinds-found.json'), 'utf8')) as Record<string, { dx: number; dy: number; w: number; h: number }>;
const facing = JSON.parse(readFileSync(resolve(levelsDir, 'kinds-facing.json'), 'utf8')) as Record<string, number>;
function looksOf(types: number[]) {
  const out: Record<string, { image: string; level: string; anim: number; dx: number; dy: number; w: number; h: number; flipped?: boolean }[]> = {};
  for (const [key, f] of Object.entries(found)) {
    const m = /^t([0-9a-f]+)(?:\.a(\d+))?-(\d+)$/.exec(key);
    if (!m || !types.includes(parseInt(m[1], 16))) continue;
    (out[String(parseInt(m[1], 16))] ??= []).push({ image: `out/levels/kinds/${key}.png`, level: String(Number(m[3]) - 1), anim: Number(m[2] ?? 0), dx: f.dx, dy: f.dy, w: f.w, h: f.h, ...(facing[key] ? { flipped: true } : {}) });
  }
  return out;
}
function itemsOf(cell: number) {
  const h = new Level(prg, cell).header;
  const at = h.bytes[0x22 - 4 + 12] | (h.bytes[0x22 - 4 + 13] << 8);
  const b = (a: number) => prg[h.blocksBank * 0x2000 + (a & 0x1fff)];
  const out = [];
  for (let i = 0; i < 16; i++) {
    const x = b(at + i) | (b(at + 0x10 + i) << 8), y = b(at + 0x20 + i) | (b(at + 0x30 + i) << 8);
    if (x >= 2048) continue;
    out.push({ kind: 'item', title: `item ${i}, kind ${b(at + 0x40 + i)}`, x: x + ITEM_BOX.dx, y: y + ITEM_BOX.dy, w: ITEM_BOX.w, h: ITEM_BOX.h, gone: { address: hex(0x71b + i), mask: 1, value: 1 } });
  }
  return out;
}

const levels: Record<string, unknown> = {};
for (let cell = 0; cell < 12; cell++) {
  const n = cell + 1;
  const sprite = sprites[String(n)];
  const marks = (objects[String(n)] ?? [])
    .filter((o) => o.type === 6)
    .map((o) => ({
      kind: 'prisoner',
      ...((order[String(n)] ?? []).includes(o.i) ? { label: String(order[String(n)].indexOf(o.i) + 1) } : {}),
      x: o.x + (sprite?.dx ?? -8),
      y: o.y + (sprite?.dy ?? -15),
      w: sprite?.w ?? 16,
      h: sprite?.h ?? 32,
      ...(sprite ? { image: `out/levels/prisoners/${two(n)}.png` } : {}),
      gone: { address: hex(0x400 + o.i), value: 8 },
    }));
  const trail = ways[String(n)] ?? [];
  const prisoners = (objects[String(n)] ?? []).filter((o) => o.type === 6);
  const paths: { kind: string; points: number[]; to?: number; done?: { address: string; value: number }; touch?: [number, number, number] }[] = [];
  let from = 0;
  for (const i of order[String(n)] ?? []) {
    const o = prisoners.find((p) => p.i === i)!;
    const frame = rescued[String(n)]?.[i];
    if (frame === undefined) throw new Error(`level ${n}: prisoner ${i} never rescued in the take`);
    let at = -1;
    const dist = (k: number) => Math.hypot(trail[k][0] - o.x, trail[k][1] - o.y);
    for (let k = from; k < trail.length && trail[k][2] <= frame; k++) if (trail[k][2] >= frame - 150 && (at < 0 || dist(k) < dist(at))) at = k;
    if (at < 0) throw new Error(`level ${n}: prisoner ${i}: no way in the 150 frames before frame ${frame}`);
    if (dist(at) > 40) console.warn(`level ${n}: prisoner ${i}: the way comes no nearer than ${Math.round(dist(at))} px`);
    paths.push({ kind: 'tas', points: thin(trail.slice(from, at + 1).map(([x, y]) => [x, y])).flat(), to: prisoners.indexOf(o), done: { address: hex(0x400 + i), value: 8 }, touch: [o.x, o.y, TOUCH] });
    from = at;
  }
  if (from < trail.length - 1) paths.push({ kind: 'tas', points: thin(trail.slice(from).map(([x, y]) => [x, y])).flat() });
  levels[String(cell)] = { name: cell % 3 === 2 ? `Level ${n} (boss)` : `Level ${n}`, image: `out/levels/${two(n)}.png`, marks, paths, ahead: itemsOf(cell) };
}

const world = {
  game: 'Alien 3',
  for: 'the USA cartridge',
  roms: ['6e14d69218f890d5b4806e19c599329f1b5079a1'],
  source: '~/disassembler/alien-3 STATUS §1, §6, §14, §15 (made by src/world.ts)',
  level: '$00A8',
  camera: { x: '$001A', y: '$001C' },
  field: { x: 0, y: 0, w: 256, h: 176 },
  player: { x: ['$0420', '$0440'], y: ['$0460', '$0480'] },
  marks: { prisoner: { name: 'Prisoners', color: '#7fd18b' } },
  paths: { tas: { name: 'Path to the next prisoner (Randil’s TAS)', color: '#c58bff', legs: true } },
  ahead: {
    slots: {
      count: 32, x: ['$0420', '$0440'], y: ['$0460', '$0480'], kind: '$04E0', state: '$0400',
      anim: '$04C0', dir: { cell: '$04A0', plain: 2, flip: 4 },
      kinds: Object.fromEntries(ENEMY_TYPES.map((t) => [String(t), 'enemy'])),
      box: [-16, -15, 32, 32], boxes: ENEMY_BOXES, hide: [8, 9, 10, 11],
      looks: looksOf(ENEMY_TYPES),
    },
  },
  levels,
};
writeFileSync(resolve(here, 'world.json'), JSON.stringify(world, null, 1) + '\n');
console.log(`world.json: ${Object.values(levels).reduce((s, l) => s + (l as { marks: unknown[] }).marks.length, 0)} prisoners on 12 levels`);
