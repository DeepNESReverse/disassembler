/**
 * What lives in the slots while the run fights each boss (from the frame its door teleports, `$5B`
 * cleared at `$E3E8`, to the stage's end): per boss room the slot keys of src/objects-table.ts (the
 * list kind, or `a` + the picture `$0420,X`) with the number of frames each is live.
 *   node --experimental-strip-types --no-warnings src/experiments/boss-keys.ts
 */
import { Run } from '../run.ts';
import { spawns, kindBytes } from '../objects.ts';
import { stageInPlay, STAGE_NAMES } from '../level.ts';

const ROOMS: [number, number, number][] = [
  [2, 4701, 5394],
  [0, 10124, 10793],
  [1, 15437, 16311],
  [4, 21075, 21747],
  [5, 26618, 27291],
  [3, 31886, 32548],
  [6, 37462, 38627],
];
const LISTS = Array.from({ length: 7 }, (_, a) => spawns(a));
const run = new Run();
const r = run.m.ram;
const hx2 = (v: number) => v.toString(16).padStart(2, '0');
for (const [st, a, b] of ROOMS) {
  run.to(a);
  const n = new Map<string, number>();
  for (let f = a; f <= b; f++) {
    run.to(f);
    if (stageInPlay(r) !== st) continue;
    for (let s = 1; s < 16; s++) {
      if (!(r[0x4d0 + s] & 0x80)) continue;
      const e = r[0x590 + s] !== 0xff ? LISTS[st][r[0x590 + s]] : undefined;
      const k = e && kindBytes(e.kind)[2] === r[0x420 + s] ? hx2(e.kind) : `a${hx2(r[0x420 + s])}${e ? `(entry ${e.entry} kind ${hx2(e.kind)})` : ''}`;
      n.set(k, (n.get(k) ?? 0) + 1);
    }
  }
  console.log(`${STAGE_NAMES[st]}: ${[...n].sort((p, q) => q[1] - p[1]).map(([k, c]) => `${k}×${c}`).join(' ')}`);
}
