/**
 * The passage records (level.ts passages) against the run: at every change of map (`$5C`/`$5D`
 * within an area) in the FCEUX capture, the record of the map left that leads to the map entered
 * and puts the camera (`$4F-$52`) and the hero (x `$0480`, y `$0460`) where the capture has them
 * a few frames on.
 *   node --experimental-strip-types --no-warnings src/experiments/passages-run.ts
 */
import { readCapture } from '../capture.ts';
import { interior, overhead, passages, type MapDef } from '../level.ts';

const mapOf = (r: Uint8Array): MapDef | null => {
  if (r[0x48] > 5 || r[0x5c] > 1) return null;
  try {
    return r[0x5c] ? interior(r[0x48], r[0x5d]) : overhead(r[0x5d]);
  } catch {
    return null;
  }
};
let prev: MapDef | null = null;
let pending: { from: MapDef; to: MapDef; f: number } | null = null;
let ok = 0;
let all = 0;
for (const c of readCapture()) {
  const r = c.ram;
  const cur = mapOf(r);
  if (pending && c.frame === pending.f + 2) {
    const camX = r[0x4f] | (r[0x50] << 8);
    const camY = r[0x51] | (r[0x52] << 8);
    const hit = passages(pending.from).filter((p) => p.to === pending!.to.id && p.camX === camX && p.camY === camY && p.heroX === r[0x480] && p.heroY === r[0x460]);
    all++;
    if (hit.length) ok++;
    console.log(`frame ${pending.f}: ${pending.from.id} -> ${pending.to.id} cam ${camX},${camY} hero ${r[0x480]},${r[0x460]}: ${hit.length ? `record @${hit[0].at.toString(16)}` : 'NO RECORD'}`);
    pending = null;
  }
  if (cur && prev && cur.id !== prev.id && cur.area === prev.area) pending = { from: prev, to: cur, f: c.frame };
  if (cur) prev = cur;
}
console.log(`${ok} of ${all} map changes match a record`);
