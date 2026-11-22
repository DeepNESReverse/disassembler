/**
 * Who and what the run meets (STATUS §7), read from the object slots on every 2nd frame in play:
 *
 * - Slots 0-1 are the players (Ryan is slot 0 in this one-player run), 2-3 the two enemies, 4-8 the
 *   things (weapons lying, thrown, carried). x `$83 + slot` / `$8C + slot`, depth `$9E + slot`
 *   (counting up; the feet on screen line 247 − depth), the look `$CB + slot`.
 * - An enemy: `$04F1 + slot` bit 7 while it lives (`$B47A` sets `$90` as it comes in), `$04F5 + slot` its
 *   gang 0-8 or, from 9, a boss (`$B5D9`: name `$53 + n − 9`), `$04F9 + slot` its member within the gang
 *   (name `9 × gang + member + 2`). Names: the table at `$BD20` (PRG bank 0, `$CB21`); the gangs' words
 *   from the turf strings (`$B5D0 + gang` → bank 1 strings `$7B`-`$83`, `$B5A8`).
 *
 *   node --experimental-strip-types --no-warnings src/objects.ts   → out/levels/objects-raw.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { PRG, fixed } from './level.ts';
import { string, text } from './world.ts';

export const GANG_STRING = (g: number) => PRG[0x1b5d0 + g]; // $B5D0 in bank 13 at $A000
export const gangName = (g: number) => string(GANG_STRING(g), 1).replace(/^The /, '').replace(/'s? turf.*$/, '').replace(/s turf.*$/, '').trim();

/** Name n of the table at `$BD20` (PRG bank 0), up to its $05. */
export function characterName(n: number): string {
  const table = fixed(0xcb21) | (fixed(0xcb22) << 8);
  const p = PRG[table - 0x8000 + 2 * n] | (PRG[table - 0x8000 + 2 * n + 1] << 8);
  const out: number[] = [];
  for (let i = 0; i < 16 && PRG[p - 0x8000 + i] !== 5; i++) out.push(PRG[p - 0x8000 + i]);
  return text(out);
}
export const enemyName = (gang: number, member: number) => (gang >= 9 ? characterName(0x53 + gang - 9) : characterName(9 * gang + member + 2));

export interface Seen {
  key: string;
  kind: 'enemy' | 'boss' | 'thing';
  /** gang or boss number, member; the look ($CB) for a thing. */
  a: number;
  b: number;
  name: string;
  areas: number[];
  frames: number;
  first: number;
  /** A frame and slot to draw it from: the one farthest from the other objects. */
  pick: { frame: number; slot: number; gap: number };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const seen = new Map<string, Seen>();
  for (let f = 461; f < 18898; f += 2) {
    run.to(f);
    const r = run.m.ram;
    if (r[0x42] >= 0x23 || !(run.m.lineMask[100] & 0x18)) continue;
    const cam = r[0xdc] | (r[0xdd] << 8);
    const live: { slot: number; key: string; kind: Seen['kind']; a: number; b: number; name: string }[] = [];
    for (const slot of [2, 3]) {
      if (!(r[0x4f1 + slot] & 0x80)) continue;
      const g = r[0x4f5 + slot];
      const m = r[0x4f9 + slot];
      if (g >= 9) live.push({ slot, key: `boss-${g.toString(16)}`, kind: 'boss', a: g, b: 0, name: g - 9 + 0x53 <= 0x61 ? enemyName(g, 0) : `boss ${g.toString(16)}` });
      else live.push({ slot, key: `gang-${g}-${m}`, kind: 'enemy', a: g, b: m, name: enemyName(g, m) });
    }
    for (let slot = 4; slot < 9; slot++) {
      const x = r[0x83 + slot] | (r[0x8c + slot] << 8);
      if (!x || !(r[0xd3 + slot] & 0x80)) continue;
      const look = r[0xcb + slot];
      live.push({ slot, key: `thing-${look.toString(16)}`, kind: 'thing', a: look, b: 0, name: '' });
    }
    const xs = live.map((o) => (r[0x83 + o.slot] | (r[0x8c + o.slot] << 8)) - cam);
    const players = [0, 1].map((s) => (r[0x83 + s] | (r[0x8c + s] << 8)) - cam);
    live.forEach((o, i) => {
      const sx = xs[i];
      const others = [...xs.filter((_, j) => j !== i), ...players];
      const gap = sx < 16 || sx > 240 ? -1 : Math.min(...others.map((x) => Math.abs(x - sx)), 999);
      let s = seen.get(o.key);
      if (!s) {
        s = { key: o.key, kind: o.kind, a: o.a, b: o.b, name: o.name, areas: [], frames: 0, first: f, pick: { frame: f, slot: o.slot, gap } };
        seen.set(o.key, s);
      }
      s.frames += 2;
      if (!s.areas.includes(r[0x42])) s.areas.push(r[0x42]);
      if (gap > s.pick.gap) s.pick = { frame: f, slot: o.slot, gap };
    });
  }
  mkdirSync('out/levels', { recursive: true });
  const list = [...seen.values()].sort((p, q) => p.first - q.first);
  writeFileSync('out/levels/objects-raw.json', JSON.stringify(list, null, 1) + '\n');
  for (const s of list) console.log(`${s.key.padEnd(12)} ${s.name.padEnd(8)} areas ${s.areas.map((a) => a.toString(16)).join(',')} frames ${s.frames} pick ${s.pick.frame}/${s.pick.slot} gap ${s.pick.gap}`);
}
