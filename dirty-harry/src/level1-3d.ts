/**
 * Level 1 as one scene in three dimensions (STATUS §4b): where each piece of the maps page's "Level 1"
 * (out/levels/maps.json) stands in space, and every way between them the cartridge has, with the
 * record that holds it. → out/levels/level1-3d.json
 *
 *   node --experimental-strip-types --no-warnings src/level1-3d.ts
 *
 * World pixels: x to the right, y down, z toward the viewer (the street at z 0, deeper is negative).
 *
 * The ways (bank 5's door tables, pointers at `$8020`, read through `$DE8C`; columns are map columns):
 * - `door`: table 0 (`$95B0`, `$D9C7`: street column → corridor column, Up on a street door) and table 3
 *   (`$97CA`, `$DBD8`) records whose target is street A (/$C0, `$DD37` → `$C8BB`), street B (/$40 →
 *   `$C939`) or another corridor (/$80, `$DC3D` → `$DA05`);
 * - `room`: the street rooms' doors `$C739` (word k street A, k + 10 street B, room k at `$C761`), and the
 *   corridor ↔ street room records (table 0's street side /$20, table 3's target /$20 → `$E081`, which
 *   finds the room by `$E0AC`);
 * - `office`: table 3's /$A0 targets (corridor → office, `$DC4D`), table 2's exits (`$9612`: /$80 back to
 *   a corridor, `$DA50`; /$A0 to another office, `$DE1B`);
 * - `stairs`: table 4 (`$9914`, `$DD8C`): Harry within the record's four columns; /$E0 wants Up
 *   (`$05` bit 3: `$DDEB-$DDF5`, `$06A6`), /$60 Down (bit 2, `$DDD5-$DDE5`, `$06A7`);
 * - `manhole`: table 6 (`$9BB9`) records with a street target (/$C0): sewer column ↔ street A column
 *   (`$DEB0` in, `$E011` out); `pipe`: its records inside the sewer (sewer.ts).
 *
 * Where Harry stands (his object is slot $0C: x `$1F`, y `$41`; his sprites end 37 px under `$41`,
 * measured on the street, in a corridor and in an office): street y 162 (nametable row 0), corridor 88
 * (set $56 by `$DA11-$DA15`, map row 14 at nametable row 6), office 103 (set $64 by `$DD06-$DD0A`, map
 * row 0 at nametable row 8), street room $A6 (`$C70F`). Entering puts him at: corridor column = target
 * (camera = target − 7 at `$DA18`, x $80), office first + 2 (camera first − 1, x $30), street room
 * first + 3 from street A (camera first + 1, x $28) and first + 29 from street B (camera first + 16, x
 * $D8; `$C6CA-$C711`), a street door's column (camera − 8, `$C789`).
 *
 * The plan:
 * - the street's pieces at their flat x, y 0, z 0;
 * - buildings = the floors (corridors.ts) joined by stairs; a floor reached by Up from below is a floor
 *   higher (`stairs-checked.json`, src/experiments/stairs-visit.ts: all 48 records fire with their key);
 *   the ground floor is the lowest with street A doors, else with street B doors, at z −256, its door column behind the street
 *   door's (the shift most of its doors agree on), its floor line (Harry's feet) level with the
 *   street's; each floor above 96 + 16 px higher, shifted so the stairs' columns lie over each other
 *   (the mean of the flight's two records, which land 3-6 columns apart); a building without a street
 *   door 96 px behind the floor its corridor door (/$80) opens from, level with it, or (one) 96 px
 *   behind the street room it opens from;
 * - each office 256 px behind its corridor (z −512 for a street building) behind its door, its floor
 *   line level with the corridor's; an office reached only from another office 256 px behind that one;
 * - each street room at z −256 behind its door on street B;
 * - the sewer's stretches under the street (z 0), their 2D layout from sewer.ts, each group of stretches
 *   joined by pipes shifted so its manholes' street columns lie over their sewer columns (the majority).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { prgAt, PRG } from './level.ts';
import { catalogue } from './rooms.ts';
import { pieces as corridorPieces, floorOf, type Floor } from './corridors.ts';
import { layout, stretches, pipes, pipeDir } from './sewer.ts';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { decodePng } from './png-decode.ts';

// The rooms' boxes are measured with the browser player's own measures (the one copy: its games/
// dirty-harry.js, the box builders the scene folds the pieces with).
const DH = (await import(resolve(process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player'), 'src/games/dirty-harry.js'))) as {
  officeRoom(p: { w: number; h: number; d: ArrayLike<number> }): { front: number[][]; back: number[][]; D: number };
  corridorGeometry(p: { w: number; h: number; d: ArrayLike<number> }): { frontTop: number; LF: number; RF: number; backTop: number; X0: number; X1: number; foot: number; front: number; W: number; H: number; D1: number } | null;
  OFFICE_SCALE: number;
};

const OUT = new URL('../out/levels/', import.meta.url);
const b5 = (a: number) => prgAt(5, a);
const fixed = (a: number) => PRG[0x3c000 + a - 0xc000];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);
const col = (lo: number, hi: number) => ((hi & 0x1f) << 8) | lo;
const hex = (n: number, w = 3) => n.toString(16).padStart(w, '0');
const at = (a: number) => '$' + hex(a, 4);

// ---- The pieces of maps.json's Level 1, and the map column each one's left edge is.
type MapPiece = { id: string; x: number; y: number; w: number; h: number };
const maps = JSON.parse(readFileSync(new URL('maps.json', OUT), 'utf8')) as { levels: { label: string; pieces: MapPiece[] }[] };
const flat = new Map(maps.levels.find((l) => l.label === 'Level 1')!.pieces.map((p) => [p.id, p]));
const id = (kind: string, n: number) => `level-1-${kind}-${String(n).padStart(2, '0')}`;

const places = catalogue();
const rooms = places.filter((p) => p.group === 'street rooms').map((p, k) => ({ k, first: p.start! - 1, id: id('street', k + 2) }));
const offices = places.filter((p) => p.group === 'offices').sort((a, b) => a.drawn[0] - b.drawn[0]).map((p, i) => ({ first: p.start! + 1, id: id('office', i) }));
const officeOf = new Map(offices.map((o) => [o.first, o]));
const STREET_A = id('street', 0), STREET_B = id('street', 1);
const corridorId = (c: number) => id('corridor', corridorPieces.find((p) => p.c0 <= c && c < p.c1)!.n);
const floorId = (f: Floor) => id('corridor', f.n);
const roomAt = (c: number) => rooms.find((r) => r.first - 1 <= c && c < r.first + 31)!;

/** The map column at a piece's left edge (its flat x is that column × 16, except the sewer's). */
const col0 = new Map<string, number>();
for (const [pid, p] of flat) if (!pid.startsWith('level-1-sewer')) col0.set(pid, p.x / 16);
for (const st of stretches) col0.set(id('sewer', st.n), st.c0);

// Harry's feet, in a piece's own pixels (above).
const FEET = 37;
const floorLine = (pid: string) =>
  pid.startsWith('level-1-corridor') ? 88 + FEET - 6 * 8 : pid.startsWith('level-1-office') ? 103 + FEET - 8 * 8 : pid === STREET_A || pid === STREET_B ? 162 + FEET : 0xa6 + FEET;

// ---- The links, one per record.
type Kind = 'door' | 'stairs' | 'office' | 'room' | 'manhole' | 'pipe';
interface Link { kind: Kind; from: string; fc: number; to: string; tc: number; at: string; note?: string }
const links: Link[] = [];
const streetSide = (c: number, flag: number) => (flag === 0xc0 ? STREET_A : flag === 0x40 ? STREET_B : roomAt(c).id);

// Table 0: street → corridor.
for (let a = 0x95b0; b5(a + 1) !== 0; a += 4) {
  const cc = col(b5(a), b5(a + 1)), sc = col(b5(a + 2), b5(a + 3)), sf = b5(a + 3) & 0xe0;
  links.push({ kind: sf === 0x20 ? 'room' : 'door', from: streetSide(sc, sf), fc: sc, to: corridorId(cc), tc: cc, at: at(a) });
}
// Table 3: corridor → office / corridor / street A / street B / street room.
for (let a = 0x97ca; b5(a + 1) !== 0; a += 4) {
  const cc = col(b5(a), b5(a + 1)), tc = col(b5(a + 2), b5(a + 3)), tf = b5(a + 3) & 0xe0;
  if (tf === 0xa0) links.push({ kind: 'office', from: corridorId(cc), fc: cc, to: officeOf.get(tc)!.id, tc: tc + 2, at: at(a) });
  else if (tf === 0x80) links.push({ kind: 'door', from: corridorId(cc), fc: cc, to: corridorId(tc), tc, at: at(a) });
  else links.push({ kind: tf === 0x20 ? 'room' : 'door', from: corridorId(cc), fc: cc, to: streetSide(tc, tf), tc, at: at(a) });
}
// Table 2: the offices' exits.
for (let a = 0x9612; a < 0x97c4; a += 7) {
  const o = officeOf.get(col(b5(a), b5(a + 1)))!;
  for (const k of [2, 4]) {
    const tc = col(b5(a + k), b5(a + k + 1)), tf = b5(a + k + 1) & 0xe0;
    if (tf === 0x80) links.push({ kind: 'office', from: o.id, fc: o.first + 2, to: corridorId(tc), tc, at: at(a), note: `exit ${k === 2 ? 'A' : 'B'}` });
    else if (tf === 0xa0) links.push({ kind: 'office', from: o.id, fc: o.first + 2, to: officeOf.get(tc)!.id, tc: tc + 2, at: at(a), note: `exit ${k === 2 ? 'A' : 'B'}` });
  }
}
// The street rooms' doors: `$C739` words k (street A) and k + 10 (street B) open room k (`$C761`).
for (const r of rooms) {
  const da = fixedWord(0xc739 + r.k * 2), db = fixedWord(0xc739 + (r.k + 10) * 2);
  links.push({ kind: 'room', from: STREET_A, fc: da, to: r.id, tc: r.first + 3, at: at(0xc739 + r.k * 2) });
  links.push({ kind: 'room', from: STREET_B, fc: db, to: r.id, tc: r.first + 29, at: at(0xc739 + (r.k + 10) * 2) });
}
// Table 4: the stairs (the record's four columns; the spot is its first).
interface Stair { at: number; from: number; to: number; up: boolean }
const stairs: Stair[] = [];
for (let a = 0x9914; b5(a + 1) !== 0; a += 4) {
  const s = { at: a, from: col(b5(a), b5(a + 1)), to: col(b5(a + 2), b5(a + 3)), up: (b5(a + 1) & 0xe0) === 0xe0 };
  stairs.push(s);
  links.push({ kind: 'stairs', from: corridorId(s.from), fc: s.from, to: corridorId(s.to), tc: s.to, at: at(a), note: s.up ? 'up' : 'down' });
}
// Table 6: manholes and pipes.
const stretchOf = (c: number) => stretches.find((s) => s.c0 <= c && c < s.c1);
const manholes: { at: number; street: number; sewer: number }[] = [];
for (const p of pipes) {
  if (p.toFlags === 0xc0) {
    manholes.push({ at: p.at, street: p.to, sewer: p.from });
    links.push({ kind: 'manhole', from: STREET_A, fc: p.to, to: id('sewer', stretchOf(p.from)!.n), tc: p.from, at: at(p.at) });
  } else if (p.fromFlags !== 0xc0) {
    const A = stretchOf(p.from), B = stretchOf(p.to);
    if (A && B && A !== B) links.push({ kind: 'pipe', from: id('sewer', A.n), fc: p.from, to: id('sewer', B.n), tc: p.to, at: at(p.at), note: pipeDir(p) < 0 ? 'up' : 'down' });
  }
}

// ---- Placement.
/**
 * A piece's place: its top left (x, y, z); `m`, when it is turned (the seams set by eye), its axes in
 * the world — the columns of its turn, [ux, uy, uz, vx, vy, vz, nx, ny, nz]: a point (a, b) of its
 * picture at (x, y, z) + a u + b v.
 */
interface Pos { x: number; y: number; z: number; m?: number[] }
const pos = new Map<string, Pos>();
const conflicts: string[] = [];
const notes: string[] = [];
/** The value most of `xs` agree on to `tol` px (a column), ties to the median. */
function majority(xs: number[], tol = 16): { v: number; agree: number } {
  const s = [...xs].sort((a, b) => a - b), med = s[s.length >> 1];
  let v = med, agree = -1;
  for (const c of s) {
    const k = s.filter((x) => Math.abs(x - c) <= tol).length;
    if (k > agree || (k === agree && Math.abs(c - med) < Math.abs(v - med))) (v = c), (agree = k);
  }
  return { v, agree };
}
// The street. Street B stands higher than street A (the user's call, 2026-12-06): the buildings with
// doors on both open street B's on upper floors — corridor 08 → 11 and 20 → 23 three floors up, 29 → 31
// two — so street B, its rooms and the buildings entered from it alone go up three floors (3 × 112 px).
const B_RISE = -3 * (96 + 16);
for (const [pid, p] of flat) if (/^level-1-street-0[01]$/.test(pid)) pos.set(pid, { x: p.x, y: pid.endsWith('01') ? B_RISE : 0, z: 0 });
for (const r of rooms) {
  const db = fixedWord(0xc739 + (r.k + 10) * 2);
  pos.set(r.id, { x: (db - (r.first + 29) + col0.get(r.id)!) * 16, y: B_RISE, z: -256 });
}
const STREET_FLOOR = floorLine(STREET_A);
const C_FLOOR = floorLine(id('corridor', 0)), O_FLOOR = floorLine(id('office', 0));
const STEP = 96 + 16;

// The buildings: floors joined by stairs. A pair's shift (B's columns − A's, in px, as world x of
// column c on floor F = c × 16 + shift(F)) from each record: from column p on P, to column q on Q →
// shift(Q) − shift(P) = (p − q) × 16; Up → Q a floor above P.
const floorList = corridorPieces.filter((p) => p.floor).map((p) => p.floor!);
type Edge = { a: number; b: number; d: number[]; up: number[]; recs: string[] };
const edges = new Map<string, Edge>();
for (const s of stairs) {
  const P = floorOf(s.from)!, Q = floorOf(s.to)!;
  const [a, b, d, up] = P.n < Q.n ? [P.n, Q.n, (s.from - s.to) * 16, s.up ? 1 : -1] : [Q.n, P.n, (s.to - s.from) * 16, s.up ? -1 : 1];
  const k = `${a}/${b}`;
  if (!edges.has(k)) edges.set(k, { a, b, d: [], up: [], recs: [] });
  const e = edges.get(k)!;
  e.d.push(d), e.up.push(up), e.recs.push(at(s.at));
}
const stairJoins = [...edges.values()].map((e) => {
  // A flight's two records land a few columns apart (000 → 01c up, 01a → 002 down: the foot at 000-003,
  // the head at 01a-01d): the mean of their shifts puts the flight's two ends over each other.
  const mean = Math.round(e.d.reduce((a, b) => a + b, 0) / e.d.length);
  const m = { v: mean, agree: e.d.filter((x) => Math.abs(x - mean) <= 16).length };
  const ups = e.up.filter((u) => u > 0).length, downs = e.up.length - ups;
  if (ups && downs) conflicts.push(`stairs ${e.recs.join(' ')}: floors ${e.a + 1}/${e.b + 1} — ${ups} records say ${e.b + 1} is above, ${downs} below`);
  if (m.agree < e.d.length) notes.push(`stairs ${e.recs.join(' ')} (floors ${e.a + 1}/${e.b + 1}): shifts ${e.d.map((x) => x / 16).join(', ')} columns, ${m.agree} of ${e.d.length} within a column of their mean, ${m.v / 16} taken`);
  return { a: e.a, b: e.b, dx: m.v, dlevel: ups >= downs ? 1 : -1, spread: (Math.max(...e.d) - Math.min(...e.d)) / 16 };
});
// Components and levels.
const level = new Map<number, number>(), shift = new Map<number, number>(), building = new Map<number, number>();
let nb = 0;
for (const f of floorList) {
  if (level.has(f.n)) continue;
  level.set(f.n, 0), shift.set(f.n, 0), building.set(f.n, nb);
  for (let grew = true; grew; ) {
    grew = false;
    for (const j of stairJoins) {
      const ha = level.has(j.a), hb = level.has(j.b);
      if (ha && hb && building.get(j.a) === nb) {
        if (level.get(j.b)! - level.get(j.a)! !== j.dlevel) conflicts.push(`stairs floors ${j.a + 1}/${j.b + 1}: the levels disagree around a loop`);
        if (shift.get(j.b)! - shift.get(j.a)! !== j.dx) notes.push(`stairs floors ${j.a + 1}/${j.b + 1}: the shift around a loop is ${(shift.get(j.b)! - shift.get(j.a)! - j.dx) / 16} columns off`);
        continue;
      }
      if (ha === hb) continue;
      if (ha) level.set(j.b, level.get(j.a)! + j.dlevel), shift.set(j.b, shift.get(j.a)! + j.dx), building.set(j.b, nb);
      else level.set(j.a, level.get(j.b)! - j.dlevel), shift.set(j.a, shift.get(j.b)! - j.dx), building.set(j.a, nb);
      grew = true;
    }
  }
  nb++;
}
const floorsOf = (b: number) => floorList.filter((f) => building.get(f.n) === b);
// Each building's ground floor: the one its street A/B doors open (table 0 and table 3 /$C0, /$40).
const streetDoors = links.filter((l) => l.kind === 'door' && (l.from === STREET_A || l.from === STREET_B || l.to === STREET_A || l.to === STREET_B));
const placedB = new Map<number, { ground: number; base: number }>(); // building → ground floor, its shift
const buildings: { n: number; floors: number; ground: string; doors: number; via: string }[] = [];
const placeBuilding = (b: number, groundFloor: number, groundShift: number, y: number, z: number, via: string, doors: number) => {
  const delta = groundShift - shift.get(groundFloor)!;
  const l0 = level.get(groundFloor)!;
  for (const f of floorsOf(b)) {
    const pid = floorId(f);
    pos.set(pid, { x: col0.get(pid)! * 16 + shift.get(f.n)! + delta, y: y - (level.get(f.n)! - l0) * STEP, z });
  }
  placedB.set(b, { ground: groundFloor, base: delta });
  buildings.push({ n: b, floors: floorsOf(b).length, ground: floorId(floorList[groundFloor]), doors, via });
};
const shiftOf = (f: number) => shift.get(f)! + placedB.get(building.get(f)!)!.base; // world x − column × 16
for (let b = 0; b < nb; b++) {
  const fl = new Set(floorsOf(b).map((f) => f.n));
  const doors = streetDoors.filter((l) => {
    const c = l.from.startsWith('level-1-corridor') ? l.fc : l.tc;
    return fl.has(floorOf(c)!.n);
  });
  if (!doors.length) continue;
  // The ground floor: the lowest with street A doors, else the lowest with street B doors.
  const byFloor = new Map<number, typeof doors>();
  for (const d of doors) {
    const f = floorOf(d.from.startsWith('level-1-corridor') ? d.fc : d.tc)!.n;
    byFloor.set(f, [...(byFloor.get(f) ?? []), d]);
  }
  const onA = (f: number) => byFloor.get(f)!.some((d) => d.from === STREET_A || d.to === STREET_A);
  const ground = [...byFloor.keys()].sort((x, y) => Number(onA(y)) - Number(onA(x)) || level.get(x)! - level.get(y)!)[0];
  for (const f of byFloor.keys())
    if (f !== ground)
      conflicts.push(`building of ${floorId(floorList[ground])}: ${floorId(floorList[f])}, ${level.get(f)! - level.get(ground)!} floors above the ground floor, has ${byFloor.get(f)!.length} street ${onA(f) ? 'A' : 'B'} door records (${byFloor.get(f)!.map((d) => d.at).join(' ')}); the street is one plane here, so they do not meet`);
  // The shift each door asks for: corridor column c behind street column s → world shift = (s − c) × 16 for the ground floor.
  const want = byFloor.get(ground)!.map((d) => {
    const [cc, sc] = d.from.startsWith('level-1-corridor') ? [d.fc, d.tc] : [d.tc, d.fc];
    return (sc - cc) * 16;
  });
  const m = majority(want);
  if (m.agree < want.length) conflicts.push(`building of ${floorId(floorList[ground])}: its street doors ask for shifts ${want.map((x) => x / 16).join(', ')} columns; ${m.agree} of ${want.length} agree on ${m.v / 16}`);
  placeBuilding(b, ground, m.v, STREET_FLOOR - C_FLOOR + (onA(ground) ? 0 : B_RISE), -256, `street doors ${byFloor.get(ground)!.map((d) => d.at).join(' ')}`, doors.length);
}
// Buildings without a street door: by a corridor door (/$80) from a placed building (the floor it
// opens level with the floor it leaves, the door columns over each other, 96 px behind it: the door
// is in the corridor's back wall, Up as into an office), repeated while one is
// placed; then one by a street room's corridor door (96 px behind the room), and again.
const c80 = links.filter((l) => l.kind === 'door' && l.from.startsWith('level-1-corridor') && l.to.startsWith('level-1-corridor'))
  .map((l) => ({ l, ff: floorOf(l.fc)!.n, tf: floorOf(l.tc)!.n }));
const byCorridorDoor = (b: number) => {
  const fl = new Set(floorsOf(b).map((f) => f.n));
  const ways = c80.filter((x) => (fl.has(x.tf) && placedB.has(building.get(x.ff)!)) || (fl.has(x.ff) && placedB.has(building.get(x.tf)!)));
  if (!ways.length) return false;
  const want = ways.map(({ l, ff, tf }) => (fl.has(tf) ? { f: tf, s: shiftOf(ff) + (l.fc - l.tc) * 16, y: pos.get(floorId(floorList[ff]))!.y } : { f: ff, s: shiftOf(tf) + (l.tc - l.fc) * 16, y: pos.get(floorId(floorList[tf]))!.y }));
  const m = majority(want.map((w) => w.s));
  const w0 = want.find((w) => w.s === m.v)!;
  if (m.agree < want.length) conflicts.push(`building of ${floorId(floorList[w0.f])}: its corridor doors ask for shifts ${want.map((x) => x.s / 16).join(', ')} columns; ${m.v / 16} taken`);
  placeBuilding(b, w0.f, m.v, w0.y, pos.get(floorId(floorList[fl.has(ways[0].tf) ? ways[0].ff : ways[0].tf]))!.z - 96, `corridor doors ${ways.map((x) => x.l.at).join(' ')}`, 0);
  return true;
};
const byRoom = (b: number) => {
  const fl = new Set(floorsOf(b).map((f) => f.n));
  const viaRoom = links.filter((l) => l.kind === 'room' && ((l.from.startsWith('level-1-corridor') && fl.has(floorOf(l.fc)!.n)) || (l.to.startsWith('level-1-corridor') && fl.has(floorOf(l.tc)!.n))));
  if (!viaRoom.length) return false;
  const want = viaRoom.map((l) => {
    const [cc, rid, rc] = l.from.startsWith('level-1-corridor') ? [l.fc, l.to, l.tc] : [l.tc, l.from, l.fc];
    return { f: floorOf(cc)!.n, s: pos.get(rid)!.x + (rc - col0.get(rid)!) * 16 - cc * 16 };
  });
  const m = majority(want.map((w) => w.s));
  const w0 = want.find((w) => w.s === m.v)!;
  placeBuilding(b, w0.f, m.v, STREET_FLOOR - C_FLOOR, -256 - 96, `street room doors ${viaRoom.map((l) => l.at).join(' ')}`, 0);
  return true;
};
for (let progress = true; progress; ) {
  progress = false;
  for (let again = true; again; ) {
    again = false;
    for (let b = 0; b < nb; b++) if (!placedB.has(b) && byCorridorDoor(b)) again = progress = true;
  }
  for (let b = 0; b < nb && !progress; b++) if (!placedB.has(b) && byRoom(b)) progress = true;
}
for (let b = 0; b < nb; b++) if (!placedB.has(b)) conflicts.push(`building of ${floorId(floorsOf(b)[0])}: no way in found`);
// The unused piece after the last floor: beside the last floor, as on the map.
for (const p of corridorPieces.filter((p) => !p.floor)) {
  const prev = floorList[floorList.length - 1], pp = pos.get(floorId(prev))!;
  pos.set(id('corridor', p.n), { x: col0.get(id('corridor', p.n))! * 16 + shiftOf(prev.n), y: pp.y, z: pp.z });
}
// Offices: behind their corridor door (table 3 /$A0); the inner ones behind the office they open from.
for (const o of offices) {
  const ins = links.filter((l) => l.kind === 'office' && l.to === o.id && l.from.startsWith('level-1-corridor') && pos.has(l.from));
  if (!ins.length) continue;
  const want = ins.map((l) => ({ s: shiftOf(floorOf(l.fc)!.n) + (l.fc - (o.first + 2)) * 16, y: pos.get(l.from)!.y + C_FLOOR - O_FLOOR, z: pos.get(l.from)!.z - 256 }));
  const m = majority(want.map((w) => w.s));
  if (m.agree < want.length) conflicts.push(`${o.id}: its corridor doors ${ins.map((l) => l.at).join(' ')} ask for x ${want.map((w) => w.s).join(', ')}`);
  const exits = links.filter((l) => l.kind === 'office' && l.from === o.id && l.to.startsWith('level-1-corridor'));
  for (const e of exits) if (!ins.some((l) => l.from === e.to)) conflicts.push(`${o.id}: exit ${e.at} leads to ${e.to}, not the corridor that opens it (${ins.map((l) => l.from).join(', ')})`);
  const w0 = want.find((w) => w.s === m.v)!;
  pos.set(o.id, { x: m.v + col0.get(o.id)! * 16, y: w0.y, z: w0.z });
}
for (let pass = 0; pass < 4; pass++)
  for (const o of offices) {
    if (pos.has(o.id)) continue;
    const from = links.find((l) => l.kind === 'office' && l.to === o.id && pos.has(l.from) && l.from.startsWith('level-1-office'));
    if (!from) continue;
    const fp = pos.get(from.from)!;
    pos.set(o.id, { x: fp.x + (from.fc - col0.get(from.from)!) * 16 - (o.first + 2 - col0.get(o.id)!) * 16, y: fp.y, z: fp.z - 256 });
  }
for (const o of offices) if (!pos.has(o.id)) conflicts.push(`${o.id} (office ${hex(o.first)}): no way in found`);
// The offices as rooms of their building (the user, 2026-12-06): each corridor floor's offices right
// behind it, level with it, each at its own door's column; where two would overlap the later one (in
// their doors' order) goes one layer deeper, ROOM_Z apart — a floor's rooms one or two layers deep
// behind its corridor. An office opened only from another office goes in that office's floor.
const ROOM_Z = 128;
const homeOf = new Map<string, string>();
for (const o of offices) {
  const l = links.find((k) => k.kind === 'office' && k.to === o.id && k.from.startsWith('level-1-corridor') && pos.has(k.from));
  if (l && pos.has(o.id)) homeOf.set(o.id, l.from);
}
for (let pass = 0; pass < 4; pass++)
  for (const o of offices) {
    if (homeOf.has(o.id) || !pos.has(o.id)) continue;
    const l = links.find((k) => k.kind === 'office' && k.to === o.id && homeOf.has(k.from));
    if (l) homeOf.set(o.id, homeOf.get(l.from)!);
  }
const rows = new Map<string, string[]>();
for (const [o, c] of homeOf) rows.set(c, [...(rows.get(c) ?? []), o]);
let deep = 0;
for (const [c, row] of rows) {
  const cp = pos.get(c)!;
  row.sort((a, b) => pos.get(a)!.x - pos.get(b)!.x);
  const layers: [number, number][][] = [];
  for (const o of row) {
    const x0 = pos.get(o)!.x, x1 = x0 + flat.get(o)!.w;
    let k = 0;
    while (layers[k]?.some(([a, b]) => x0 < b && a < x1)) k++;
    (layers[k] ??= []).push([x0, x1]);
    if (k) deep++;
    pos.set(o, { x: x0, y: cp.y + C_FLOOR - O_FLOOR, z: cp.z - ROOM_Z * (k + 1) });
  }
}
// The street's rooms between the street and the buildings (z −128), each at its door; one that would
// overlap another goes 48 px deeper.
{
  const layers: [number, number][][] = [];
  for (const r of [...rooms].sort((a, b) => pos.get(a.id)!.x - pos.get(b.id)!.x)) {
    const p = pos.get(r.id)!, x0 = p.x, x1 = x0 + flat.get(r.id)!.w;
    let k = 0;
    while (layers[k]?.some(([a, b]) => x0 < b && a < x1)) k++;
    (layers[k] ??= []).push([x0, x1]);
    pos.set(r.id, { ...p, z: -128 - 48 * k });
  }
}
notes.push(`offices as rooms: ${homeOf.size} offices behind ${rows.size} corridor floors, ${deep} in a second or deeper layer`);

// ---- The offices turned to their doors (the user, 2026-12-08, office 1 set by hand on the room page
// src/play/room-editor.html: "the room's way in must be across from the door", the size 0.9 against the
// corridor, "the others after this one"): each office's box (the player's roomBox of officeRoom) turned
// about the upright axis so that the wall its own door is in — the left one, where the player comes in
// (its entry column, first + 2) — faces the door it is entered by, right behind that room's wall, its
// floor level with that room's, OFFICE_SCALE times its picture's size. Entered from a corridor: the
// corridor's door in its back wall (or a side wall, by the column). Entered only from another office
// (table 2's /$A0 exits, recorded at that office's own entry column): the middle of that office's back
// wall. Every corridor and office box as the scene folds it (the same measures, its picture's own px).
type V3 = [number, number, number];
interface Geo { bx: number; by: number; W: number; H: number; D: number; f: number[][]; b: number[][] }
const pictureOf = (pid: string) => {
  const f = flat.get(pid) as MapPiece & { src?: string };
  const im = decodePng(readFileSync(new URL(f.src ?? `${pid}.png`, OUT)));
  return { w: im.width, h: im.height, d: im.data };
};
const geoOf = new Map<string, Geo | null>();
const geo = (pid: string): Geo | null => {
  if (geoOf.has(pid)) return geoOf.get(pid)!;
  let g: Geo | null = null;
  if (pid.startsWith('level-1-corridor')) {
    const c = DH.corridorGeometry(pictureOf(pid));
    if (c) g = { bx: c.LF, by: c.frontTop, W: c.W, H: c.H, D: c.D1, f: [[c.LF, c.frontTop], [c.RF, c.frontTop], [c.RF, c.front], [c.LF, c.front]], b: [[c.X0, c.backTop], [c.X1, c.backTop], [c.X1, c.foot], [c.X0, c.foot]] };
  } else if (pid.startsWith('level-1-office')) {
    const r = DH.officeRoom(pictureOf(pid)), [f0, f1, f2, f3] = r.front;
    // As roomBox builds it: W, H the front's mean width and height, at its top left.
    g = { bx: Math.min(f0[0], f3[0]), by: Math.min(f0[1], f1[1]), W: Math.max(1, Math.round((f1[0] - f0[0] + f2[0] - f3[0]) / 2)), H: Math.max(1, Math.round((f3[1] - f0[1] + f2[1] - f1[1]) / 2)), D: Math.max(1, Math.round(r.D)), f: r.front, b: r.back };
  }
  geoOf.set(pid, g);
  return g;
};
/** A door's point on a room's floor (its picture's coordinates, z 0 its front) for a picture column, and the way out through it. */
const doorLocal = (g: Geo, x: number, wall?: 'back'): { p: V3; n: V3 } => {
  const [f0, f1] = g.f, [b0, b1] = g.b, floor = g.by + g.H;
  const clamp = (t: number) => Math.max(0, Math.min(1, t));
  if (wall === 'back' || (x >= b0[0] && x <= b1[0])) {
    const xx = wall === 'back' ? (b0[0] + b1[0]) / 2 : x;
    return { p: [g.bx + ((xx - b0[0]) * g.W) / Math.max(1, b1[0] - b0[0]), floor, -g.D], n: [0, 0, -1] };
  }
  if (x < b0[0]) return { p: [g.bx, floor, -clamp((x - f0[0]) / Math.max(1, b0[0] - f0[0])) * g.D], n: [-1, 0, 0] };
  return { p: [g.bx + g.W, floor, -clamp((f1[0] - x) / Math.max(1, f1[0] - b1[0])) * g.D], n: [1, 0, 0] };
};
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const apply = (q: Pos, p: V3): V3 => { const m = q.m ?? I3; return [0, 1, 2].map((k) => [q.x, q.y, q.z][k] + p[0] * m[k] + p[1] * m[3 + k] + p[2] * m[6 + k]) as V3; };
const turnOf = (q: Pos, n: V3): V3 => { const m = q.m ?? I3; const v = [0, 1, 2].map((k) => n[0] * m[k] + n[1] * m[3 + k] + n[2] * m[6 + k]); const l = Math.hypot(...v) || 1; return v.map((c) => c / l) as V3; };
/** A picture column of a piece as its x in its picture (a column's middle). */
const colX = (pid: string, c: number) => (c - col0.get(pid)!) * 16 + 8;
/** The doors' points in the world, by link (both ends): the office links' lines drawn door to door. */
const doorSpots = new Map<Link, { f: V3; t: V3 }>();
const turned = new Set<string>();
const placeBehind = (o: string, l: Link, wall?: 'back') => {
  const gF = geo(l.from), gO = geo(o), pF = pos.get(l.from);
  if (!gF || !gO || !pF) return false;
  const d = doorLocal(gF, colX(l.from, l.fc), wall);
  const door = apply(pF, d.p), n = turnOf(pF, d.n);
  const k = DH.OFFICE_SCALE, th = Math.atan2(-n[2], n[0]), c = Math.cos(th), si = Math.sin(th);
  const m = [k * c, 0, -k * si, 0, k, 0, k * si, 0, k * c];
  // The office's own door: in its left wall at its entry column.
  const dO = doorLocal(gO, colX(o, l.tc));
  const at = [0, 1, 2].map((j) => door[j] + n[j] - (dO.p[0] * m[j] + dO.p[1] * m[3 + j] + dO.p[2] * m[6 + j]));
  const q: Pos = { x: at[0], y: at[1], z: at[2], m };
  pos.set(o, q);
  turned.add(o);
  doorSpots.set(l, { f: door, t: apply(q, dO.p) });
  return true;
};
{
  let fromCorridors = 0, fromOffices = 0;
  for (const o of offices) {
    const l = links.find((k) => k.kind === 'office' && k.to === o.id && k.from.startsWith('level-1-corridor') && pos.has(k.from));
    if (l && placeBehind(o.id, l)) fromCorridors++;
  }
  for (let pass = 0; pass < 6; pass++)
    for (const o of offices) {
      if (turned.has(o.id)) continue;
      const l = links.find((k) => k.kind === 'office' && k.to === o.id && turned.has(k.from));
      if (l && placeBehind(o.id, l, 'back')) fromOffices++;
    }
  // An office's exits back to its corridor: from its own door to the corridor's door at that column.
  for (const l of links) {
    if (l.kind !== 'office' || doorSpots.has(l) || !turned.has(l.from) || !l.to.startsWith('level-1-corridor')) continue;
    const gO = geo(l.from), gC = geo(l.to);
    if (!gO || !gC) continue;
    doorSpots.set(l, { f: apply(pos.get(l.from)!, doorLocal(gO, colX(l.from, l.fc)).p), t: apply(pos.get(l.to)!, doorLocal(gC, colX(l.to, l.tc)).p) });
  }
  for (const l of links) {
    if (l.kind !== 'office' || doorSpots.has(l) || !turned.has(l.from) || !turned.has(l.to)) continue;
    doorSpots.set(l, { f: apply(pos.get(l.from)!, doorLocal(geo(l.from)!, colX(l.from, l.fc)).p), t: apply(pos.get(l.to)!, doorLocal(geo(l.to)!, colX(l.to, l.tc)).p) });
  }
  notes.push(`offices turned to their doors: ${fromCorridors} behind a corridor's, ${fromOffices} behind another office's back wall, ${offices.length - turned.size} left as they were`);
}
// The sewer: sewer.ts' layout, each group (stretches joined by pipes) shifted so its manholes' street
// columns lie over their sewer columns.
const { placed } = layout();
const Y_SEWER = 224 + 64;
const group = new Map<number, number>();
{
  const adj = links.filter((l) => l.kind === 'pipe').map((l) => [Number(l.from.slice(-2)), Number(l.to.slice(-2))]);
  let g = 0;
  for (const st of stretches) {
    if (group.has(st.n)) continue;
    const q = [st.n];
    group.set(st.n, g);
    while (q.length) { const n = q.pop()!; for (const [a, b] of adj) for (const [u, v] of [[a, b], [b, a]]) if (u === n && !group.has(v)) group.set(v, g), q.push(v); }
    g++;
  }
}
const groups = [...new Set(group.values())];
const sewerShift = new Map<number, number>();
for (const g of groups) {
  const want = manholes.filter((m) => group.get(stretchOf(m.sewer)!.n) === g).map((m) => {
    const p = placed.get(stretchOf(m.sewer)!.n)!;
    return m.street * 16 - (p.ox + m.sewer * 16);
  });
  if (!want.length) { conflicts.push(`sewer group ${g}: no manhole`); sewerShift.set(g, 0); continue; }
  const m = majority(want, 4 * 16); // the sewer's own pipes miss by up to 20 columns (sewer.ts)
  if (m.agree < want.length) conflicts.push(`sewer group ${g + 1} (stretches ${stretches.filter((s) => group.get(s.n) === g).map((s) => s.n + 1).join(',')}): its ${want.length} manholes ask for shifts ${want.map((x) => x / 16).join(', ')} columns; ${m.agree} agree within 4 columns on ${m.v / 16}`);
  sewerShift.set(g, m.v);
}
for (const st of stretches) {
  const p = placed.get(st.n)!;
  pos.set(id('sewer', st.n), { x: p.ox + st.c0 * 16 + sewerShift.get(group.get(st.n)!)!, y: Y_SEWER + p.row * 216, z: 0 });
}

// ---- The seams set by eye (the user, 2026-12-08: the sewer's stretches put under their manholes by
// hand): the workshop's 3D page moves a piece with the arrows and saves { "<piece id>": { dx, dy } }
// through the kit's maps server (POST /seams, game.json maps.seams) into seams.json, which moves the
// piece from the place given above — before the links' spots, so the lines go with it.
// A record may also move it in depth (dz) and turn it (m: its axes, as Pos.m — the page turns a piece
// or a group about an axis through their middle, 2026-12-08).
const SEAMS: Record<string, { dx: number; dy: number; dz?: number; m?: number[] }> = existsSync('seams.json') ? JSON.parse(readFileSync('seams.json', 'utf8')) : {};
for (const [pid, d] of Object.entries(SEAMS)) {
  const p = pos.get(pid);
  if (!p) { conflicts.push(`seams.json: ${pid} is no placed piece`); continue; }
  pos.set(pid, { x: p.x + d.dx, y: p.y + d.dy, z: p.z + (d.dz ?? 0), ...(d.m ? { m: d.m } : {}) });
}

// ---- The links' spots in world pixels: a column's centre at the piece's floor line (the sewer: the
// stretch's top for a manhole, its bottom or top by the pipe's way).
const SEWER_H = 200;
const spot = (pid: string, c: number, role: 'from' | 'to', l: Link) => {
  const p = pos.get(pid)!;
  const x = p.x + (c - col0.get(pid)!) * 16 + 8;
  let y = p.y + floorLine(pid);
  if (pid.startsWith('level-1-sewer')) {
    const down = l.note === 'down';
    y = l.kind === 'manhole' ? p.y : p.y + ((role === 'from') === down ? SEWER_H : 0);
  }
  if (!p.m) return { x, y, z: p.z };
  // A turned piece: the spot's offset in its picture along its axes.
  const a = x - p.x, b = y - p.y, m = p.m;
  return { x: p.x + a * m[0] + b * m[3], y: p.y + a * m[1] + b * m[4], z: p.z + a * m[2] + b * m[5] };
};
const unplacedLinks = links.filter((l) => !pos.has(l.from) || !pos.has(l.to));
if (unplacedLinks.length) conflicts.push(`${unplacedLinks.length} links touch an unplaced piece: ${unplacedLinks.slice(0, 8).map((l) => `${l.at} ${l.from}→${l.to}`).join(', ')}`);
const outLinks = links.filter((l) => pos.has(l.from) && pos.has(l.to)).map((l) => {
  // (An office link between turned rooms: door to door, moved with any seam of either room.)
  const ds = doorSpots.get(l), moved = (pid: string, v: V3) => { const d = SEAMS[pid]; return d && !d.m ? { x: v[0] + d.dx, y: v[1] + d.dy, z: v[2] + (d.dz ?? 0) } : { x: v[0], y: v[1], z: v[2] }; };
  const f = ds ? moved(l.from, ds.f) : spot(l.from, l.fc, 'from', l), t = ds ? moved(l.to, ds.t) : spot(l.to, l.tc, 'to', l);
  // (fz, tz: the spots' depth — a turned piece's are not at its z.)
  return { kind: l.kind, from: l.from, fx: f.x, fy: f.y, fz: f.z, to: l.to, tx: t.x, ty: t.y, tz: t.z, at: l.at.toLowerCase(), ...(l.note ? { note: l.note } : {}) };
});
const missing = [...flat.keys()].filter((k) => !k.startsWith('level-1-') ? false : !pos.has(k));
if (missing.length) conflicts.push(`pieces without a place: ${missing.join(' ')}`);
const piecesOut: Record<string, Pos> = {};
for (const k of flat.keys()) if (pos.has(k)) piecesOut[k] = pos.get(k)!;
writeFileSync(new URL('level1-3d.json', OUT), JSON.stringify({ pieces: piecesOut, links: outLinks, seams: SEAMS }, null, 1) + '\n');

// ---- Report.
const count = (k: Kind) => links.filter((l) => l.kind === k).length;
console.log(`pieces ${Object.keys(piecesOut).length}; links ${links.length}: ${(['door', 'stairs', 'office', 'room', 'manhole', 'pipe'] as Kind[]).map((k) => `${k} ${count(k)}`).join(', ')}`);
const levels = (b: number) => floorsOf(b).map((f) => level.get(f.n)! - level.get(placedB.get(b)?.ground ?? f.n)!);
console.log(`${floorList.length} floors in ${nb} buildings:`);
for (const b of buildings.sort((x, y) => x.n - y.n)) {
  const ls = levels(b.n);
  console.log(`  ${b.n}: ${b.floors} floors (levels ${Math.min(...ls)}..${Math.max(...ls)}), ground ${b.ground}, ${b.doors} street door records; placed by ${b.via}`);
}
// Which floors of each building open on street A, street B, a street room (level 0 = its lowest floor).
for (let b = 0; b < nb; b++) {
  const fl = floorsOf(b), lo = Math.min(...fl.map((f) => level.get(f.n)!));
  const what = (f: Floor) => {
    const fid = floorId(f), ls = links.filter((l) => l.from === fid || l.to === fid);
    const tag = [ls.some((l) => l.from === STREET_A || l.to === STREET_A) ? 'A' : '', ls.some((l) => l.from === STREET_B || l.to === STREET_B) ? 'B' : '', ls.some((l) => l.kind === 'room') ? 'R' : '', ls.some((l) => l.kind === 'door' && l.from.startsWith('level-1-corridor') && l.to.startsWith('level-1-corridor')) ? 'C' : ''].join('');
    return `${level.get(f.n)! - lo}${tag ? ':' + tag : ''}`;
  };
  if (process.env.FLOORS) console.log(`  building ${b}: ${fl.sort((x, y) => level.get(x.n)! - level.get(y.n)!).map(what).join(' ')}`);
}
for (const k of ['door', 'stairs', 'office', 'room', 'manhole', 'pipe']) {
  const ls = outLinks.filter((l) => l.kind === k);
  console.log(`  ${k}: of ${ls.length}, ${ls.filter((l) => Math.abs(l.fx - l.tx) <= 16).length} meet in x to a column, ${ls.filter((l) => Math.abs(l.fx - l.tx) <= 48).length} to 3`);
}
// Pieces in one plane (same z) that overlap.
{
  const box = (k: string) => { const p = pos.get(k)!, f = flat.get(k)!; return { ...p, w: f.w, h: f.h }; };
  const ks = [...pos.keys()];
  const over: string[] = [];
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = box(ks[i]), b = box(ks[j]);
    if (a.z === b.z && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) over.push(`${ks[i].slice(8)}/${ks[j].slice(8)}`);
  }
  console.log(`overlaps in one plane: ${over.length}${over.length ? ': ' + over.slice(0, 30).join(' ') : ''}`);
}
for (const c of conflicts) console.log('CONFLICT ' + c);
if (process.env.NOTES) for (const n of notes) console.log('note ' + n);
console.log(`notes ${notes.length}, conflicts ${conflicts.length}`);
