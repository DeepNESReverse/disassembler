/**
 * What the levels place (STATUS §8): the spawn lists in bank 3 and the entries the spawner takes.
 *   node --experimental-strip-types --no-warnings src/objects.ts   — the lists, checked against the run
 *
 * - The object slots: 15 parallel arrays of `$0F` from `$03C2` (Battletoads' structure one byte on):
 *   slot s's field f is `$03C2 + 15 f + s`. Field 0 the kind, 3/4 x (hi/lo), 5/6 depth, 7/8 height.
 *   Slots 0 and 1 are the two players.
 * - The list's pointer `$AE:$AF`: at a level's start `$D330/$D338[$10]` (`$D073`), then at each area's
 *   start `$D0CF/$D0DD[$15]` unless `$D0C1[$15]` has bit 7 set (`$D085`).
 * - The spawner (`$D0ED`-`$D1C0`, bank 3): an entry is taken once the camera x `$8E:$8D` (on maps 2 and
 *   5, by its byte 2's low bits, the camera y or nothing) is at or past bytes 1-2; it goes into a free
 *   slot (`$FF20`; kinds 1-2 into slot kind − 1) as [0 kind → `$03C2`, 1-2 the camera's mark,
 *   3-4 x → `$03EF/$03FE`, 5-6 depth → `$040D/$041C`, 7-8 height → `$042B/$043A`, 9 → `$0584`,
 *   10: low 2 bits → `$04A3`, | `$0F` → `$051B`]. `$FF` jumps to the next two bytes' address; `$FE`
 *   stops the spawner there (it returns without moving on) until the game steps the pointer past it.
 */
import { PRG, prgOf } from './level.ts';

const b3 = (a: number) => PRG[prgOf(3, a)];
const word3 = (lo: number, hi: number, i: number) => b3(lo + i) | (b3(hi + i) << 8);

export interface Entry {
  /** CPU address in bank 3. */
  at: number;
  kind: number;
  mark: number;
  x: number;
  depth: number;
  height: number;
  b9: number;
  b10: number;
}

/** The list a level ($10) starts with, and the one an area starts with (or null: it goes on). */
export const levelList = (map: number) => word3(0xd330, 0xd338, map);
export const areaList = (area: number) => (b3(0xd0c1 + area) & 0x80 ? null : word3(0xd0cf, 0xd0dd, area));

const s16 = (v: number) => (v >= 0x8000 ? v - 0x10000 : v);

/**
 * A list's entries from `at` on: `$FE` is a pause (the spawner waits there until the game moves the
 * pointer on, after a fight), stepped over; `$FF` followed; up to the next list's start (`stops`).
 */
export function listAt(at: number, stops = new Set<number>(), max = 200): Entry[] {
  const out: Entry[] = [];
  const seen = new Set<number>();
  const first = at;
  while (out.length < max && !seen.has(at) && (at === first || !stops.has(at))) {
    seen.add(at);
    const k = b3(at);
    if (k === 0xfe) {
      at++;
      continue;
    }
    if (k === 0xff) {
      at = b3(at + 1) | (b3(at + 2) << 8);
      continue;
    }
    const r = [...Array(11)].map((_, i) => b3(at + i));
    out.push({ at, kind: r[0], mark: (r[1] << 8) | r[2], x: (r[3] << 8) | r[4], depth: s16((r[5] << 8) | r[6]), height: s16((r[7] << 8) | r[8]), b9: r[9], b10: r[10] });
    at += 11;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { Run } = await import('./run.ts');
  const run = new Run();
  const taken: { frame: number; at: number; kind: number; slot: number; area: number; map: number }[] = [];
  const exec = run.m.hooks.exec;
  run.m.hooks.exec = (p) => {
    exec?.(p);
    if (p === 0xd178 && run.m.prgOffset(p) === 0x1d178) {
      const r = run.m.ram;
      const at = r[0xae] | (r[0xaf] << 8);
      taken.push({ frame: run.frame, at, kind: run.m.nes.cpu.a, slot: run.m.nes.cpu.x, area: r[0x15], map: r[0x10] });
    }
  };
  run.to(run.pads.length);
  const starts = new Set<number>();
  for (let a = 1; a <= 14; a++) if (areaList(a) !== null) starts.add(areaList(a)!);
  for (const m of [2, 3, 4, 5, 6, 7, 8, 9]) starts.add(levelList(m));
  const lists = new Map<number, Entry>();
  for (const s of starts) for (const e of listAt(s, starts)) lists.set(e.at, e);
  let ok = 0;
  const bad: string[] = [];
  for (const t of taken) {
    const e = lists.get(t.at);
    if (e && e.kind === t.kind) ok++;
    else bad.push(`frame ${t.frame} area ${t.area} entry $${t.at.toString(16)} kind $${t.kind.toString(16)}${e ? ` (list: $${e.kind.toString(16)})` : ' (not in a decoded list)'}`);
  }
  console.log(`${taken.length} entries taken over the run, ${ok} as decoded; ${lists.size} entries in the lists`);
  for (const b of bad.slice(0, 20)) console.log('  ' + b);
  const byKind = new Map<number, number>();
  for (const t of taken) byKind.set(t.kind, (byKind.get(t.kind) ?? 0) + 1);
  const { writeFileSync } = await import('node:fs');
  writeFileSync('out/levels/spawn-counts.json', JSON.stringify(Object.fromEntries([...byKind].map(([k, n]) => [k.toString(16).padStart(2, '0'), n]))) + '\n');
  console.log('kinds taken: ' +[...byKind].sort((a, b) => a[0] - b[0]).map(([k, n]) => `$${k.toString(16)}×${n}`).join(' '));
}
