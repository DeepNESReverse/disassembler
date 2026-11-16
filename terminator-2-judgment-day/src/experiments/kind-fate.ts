/**
 * What becomes of each object of a kind in the run (STATUS §23): per stay in a slot (the capture's
 * RAM), its frames, its health `$04E7` and states `$05A8` in order, the hit flags `$04E8` seen, where
 * it was and where the player was when it left.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-fate.ts <kind hex> [from] [to]
 */
import { readCapture } from '../capture.ts';

const kind = parseInt(process.argv[2] ?? '0a', 16);
const from = Number(process.argv[3] ?? 0), to = Number(process.argv[4] ?? 1e9);
interface Stay { slot: number; first: number; last: number; hp: number[]; states: number[]; hits: number; x: number[]; left: string }
const open = new Map<number, Stay>();
const done: Stay[] = [];
const w = (r: Uint8Array, a: number) => r[a] | (r[a + 1] << 8);
for (const c of readCapture()) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  const r = c.ram;
  for (let s = 2; s < 0x20; s += 2) {
    const st = open.get(s);
    if (r[0x547 + s] !== kind) {
      if (st) {
        st.left = `player ${w(r, 0x427)},${w(r, 0x447)}`;
        done.push(st);
        open.delete(s);
      }
      continue;
    }
    const v = st ?? { slot: s, first: c.frame, last: c.frame, hp: [], states: [], hits: 0, x: [], left: '' };
    v.last = c.frame;
    if (v.hp.at(-1) !== r[0x4e7 + s]) v.hp.push(r[0x4e7 + s]);
    const state = r[0x5a8 + s] & 0x7f;
    if (v.states.at(-1) !== state) v.states.push(state);
    if (r[0x4e8 + s] & 0x41) v.hits++;
    const x = w(r, 0x427 + s);
    if (!v.x.length || Math.abs(v.x.at(-1)! - x) > 64) v.x.push(x);
    open.set(s, v);
  }
}
for (const v of [...done, ...open.values()].sort((a, b) => a.first - b.first)) {
  console.log(`slot ${v.slot.toString(16)} ${v.first}-${v.last}: health ${v.hp.join('→')}, states ${v.states.map((s) => s.toString(16)).join('→')}, hit-flag frames ${v.hits}, x ${v.x.join('→')}; left with the ${v.left || '(still on)'}`);
}
