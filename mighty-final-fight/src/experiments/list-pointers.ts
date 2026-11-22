/**
 * The spawn list pointers `$72-$7B` per part, read off the FCEUX capture on the frames they change, and
 * each part's list decoded (objects.ts) with its kinds' records (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/list-pointers.ts
 */
import { readCapture } from '../capture.ts';
import { decodeList, kindRecord } from '../objects.ts';

const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
let last = '';
const byPart = new Map<number, { frame: number; p: number[] }>();
for (const c of readCapture()) {
  const p = [...c.ram.subarray(0x72, 0x7c)];
  const k = p.join(',');
  if (k !== last && p[1] >= 0x80) {
    byPart.set(c.ram[0x67], { frame: c.frame, p });
    last = k;
  }
}
for (const [part, { frame, p }] of [...byPart].sort((a, b) => a[0] - b[0])) {
  const w = (i: number) => p[i] | (p[i + 1] << 8);
  const l = decodeList(part, { xl: w(0), xh: w(2), yl: w(4), yh: w(6), kind: w(8) });
  console.log(`part ${part} (from frame ${frame}): x lo $${h(w(0), 4)} x hi $${h(w(2), 4)} y lo $${h(w(4), 4)} y hi $${h(w(6), 4)} kind $${h(w(8), 4)}: ${l.entries.length} entries`);
  for (const e of l.entries) {
    const r = kindRecord(e.kind);
    console.log(`  #${e.index}: x ${e.x} y ${e.y} kind ${h(e.kind)}  [${h(r.cell560)} ${h(r.anim)} ${h(r.cell580)} ${h(r.cell440)} | ${h(r.energy)} ${h(r.cell4f0)} ${h(r.cell5b0)}]`);
  }
}
