/**
 * The pickups' places (src/items.ts → out/levels/items.json) against the game's own sprites: on
 * every frame of the run a pickup's slot (11) is drawn wholly on the field, the top-left of its
 * sprites (the drawer `$F3D8`'s for slot 11, as src/objects-table.ts tells them) on the map — the
 * screen x plus the camera, the line less 59 — against the item's `left`/`top`.
 *   node --experimental-strip-types --no-warnings src/experiments/items-check.ts
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';

const items: { map: string; at: number; left: number; top: number; taken: number | null }[] = JSON.parse(readFileSync('out/levels/items.json', 'utf8')).items;
const byAt = new Map(items.map((it) => [it.at, it]));
const run = new Run();
const m = run.m;
let slot = -1;
let at = -1;
const owner = new Int8Array(64).fill(-1);
const entryOf = new Map<number, number>();
let sent: { oam: Uint8Array; owner: Int8Array; camera: number; entry: number } | null = null;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  const r = m.ram;
  if (p === 0xf3d8) slot = m.cpu.y;
  else if (p === 0xf386) slot = -1;
  else if (p === 0xdfc7) at = m.prgOffset(r[0x0c] | (r[0x0d] << 8));
  else if (p === 0xe077 && at >= 0) (entryOf.set(m.cpu.x, at), (at = -1));
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300 && (a & 3) === 1) owner[(a - 0x200) >> 2] = m.cpu.pc === 0xf4a1 || m.cpu.pc === 0xf51b ? slot : -1;
  else if (a === 0x4014) {
    const r = m.ram;
    sent = { oam: r.slice(0x200, 0x300), owner: owner.slice(), camera: ((r[0x84] << 8) | r[0x77]) - r[0x15], entry: r[0x5b] ? (entryOf.get(11) ?? -1) : -1 };
  }
};
const per = new Map<number, Map<string, number>>();
for (let f = 790; f < run.pads.length; f++) {
  const s = sent;
  run.to(f);
  if (!s || s.entry < 0 || !byAt.has(s.entry)) continue;
  const mine = [...Array(64).keys()].filter((i) => s.owner[i] === 11 && s.oam[i * 4] < 0xef);
  if (!mine.length) continue;
  const xs = mine.map((i) => s.oam[i * 4 + 3]);
  const ys = mine.map((i) => s.oam[i * 4] + 1);
  if (Math.min(...xs) < 8 || Math.max(...xs) > 240 || Math.min(...ys) < 59) continue;
  const it = byAt.get(s.entry)!;
  const d = `${Math.min(...xs) + s.camera - it.left},${Math.min(...ys) - 59 - it.top}`;
  if (!per.has(s.entry)) per.set(s.entry, new Map());
  per.get(s.entry)!.set(d, (per.get(s.entry)!.get(d) ?? 0) + 1);
}
for (const it of items) {
  const d = per.get(it.at);
  console.log(`${it.map} ${it.at.toString(16)} at ${it.left},${it.top}${it.taken ? ` taken ${it.taken}` : ''}: ${d ? [...d].map(([k, n]) => `${k} ×${n}`).join(' ') : 'never drawn in the run'}`);
}
