/**
 * The things to pick up the zones' lists place (src/objects.ts; the kinds of the group `gear` in
 * src/kind-names.ts: apples, flowers, stars, acorns, the big red crates, the red ball) on the maps,
 * with the frames the run shows and takes each (STATUS §9) → out/levels/items.json.
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * Each item lies at its entry's place plus its picture's offset from the slot's place
 * (out/levels/kinds-raw.json, src/objects-table.ts). Over the FCEUX capture: `frame` is the first
 * frame a slot holds the entry (`$0590,X`); `taken` the frame its slot let it go with Chip's middle
 * within 24 px of it (his `$0500:$04F0`, `$0520 × 240 + $0510`) and it never came back; an item
 * whose slot only let it go off the screen is left by the run. `n` numbers the taken ones in the
 * order the run takes them, per zone. `jx`, `jy`: its place on the joined map (src/compose.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { spawns } from './objects.ts';
import { NAMES } from './kind-names.ts';
import { inPlay, zone, ZONES } from './level.ts';
import { pageOf } from './maps.ts';
import { joined, joinedPlace } from './compose.ts';

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; img: string; w: number; h: number; ox: number; oy: number }[];
const look = new Map(raw.map((r) => [r.key, r]));
const GEAR = new Set(Object.entries(NAMES).filter(([k, v]) => v[1] === 'gear' && !k.startsWith('h')).map(([k]) => parseInt(k, 16)));

interface Item { level: number; zone: number; entry: number; kind: number; name: string; x: number; y: number; jx: number; jy: number; w: number; h: number; img: string; frame: number | null; taken: number | null; n: number }
const items: Item[] = [];
const byEntry = new Map<string, Item>();
for (let z = 0; z < ZONES; z++) {
  const place = joinedPlace(joined(z), zone(z));
  for (const e of spawns(z)) {
    if (!GEAR.has(e.kind)) continue;
    const key = e.kind.toString(16).padStart(2, '0');
    const l = look.get(key);
    if (!l) continue;
    const [jx, jy] = place(e.x, e.y);
    const it: Item = { level: pageOf(z), zone: z, entry: e.i, kind: e.kind, name: NAMES[key][0], x: e.x + l.ox, y: e.y + l.oy, jx: jx + l.ox, jy: jy + l.oy, w: l.w, h: l.h, img: l.img, frame: null, taken: null, n: 0 };
    items.push(it);
    byEntry.set(`${z}:${e.i}`, it);
  }
}

const prevSlot = new Map<number, string>();
for (const c of readCapture()) {
  const r = c.ram;
  const z = r[0x31];
  if (z >= ZONES || !inPlay(r)) {
    prevSlot.clear();
    continue;
  }
  const hx = (r[0x500] << 8) | r[0x4f0];
  const hy = r[0x520] * 240 + r[0x510];
  for (let s = 2; s < 16; s++) {
    const e = r[0x590 + s];
    const held = e !== 0xff && r[0x4d0 + s] & 0x80 ? `${z}:${e}` : '';
    const was = prevSlot.get(s) ?? '';
    if (held && !byEntry.get(held)?.frame && byEntry.has(held)) byEntry.get(held)!.frame = c.frame;
    if (was && was !== held && byEntry.has(was)) {
      const it = byEntry.get(was)!;
      const near = Math.abs(it.x + it.w / 2 - hx) < 24 && Math.abs(it.y + it.h / 2 - (hy - 8)) < 24;
      it.taken = near ? c.frame : null;
    }
    prevSlot.set(s, held);
  }
}
for (let z = 0; z < ZONES; z++) {
  let n = 0;
  for (const it of items.filter((i) => i.zone === z && i.taken !== null).sort((a, b) => a.taken! - b.taken!)) it.n = ++n;
}
writeFileSync('out/levels/items.json', JSON.stringify({ items }, null, 1) + '\n');
const per = new Map<string, { all: number; taken: number }>();
for (const it of items) {
  const k = it.name;
  const v = per.get(k) ?? { all: 0, taken: 0 };
  v.all++;
  if (it.taken !== null) v.taken++;
  per.set(k, v);
}
console.log(`${items.length} items: ${[...per].map(([k, v]) => `${k} ${v.all} (${v.taken} taken)`).join(', ')}`);
