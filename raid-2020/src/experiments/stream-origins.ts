/**
 * Who fills the nametables while level n plays (visit.ts' walk), and where in the PRG the bytes come
 * from: the kit's taint (libs/kit/src/taint.ts) on the visit run, plus who writes the VRAM queue
 * `$0300-$037F` that the NMI's `$9DDE` copies to `$2007` (prg 01E13).
 *   node --experimental-strip-types --no-warnings src/experiments/stream-origins.ts <n> <from> <to>
 */
import { intoLevel, camera } from '../visit.ts';
import { Taint, originOffset, isDerived } from '../../libs/kit/src/taint.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const [n, from, to] = positional().map(Number);
const run = intoLevel(n);
const m = run.m;
run.to(from);
const visitExec = m.hooks.exec!;
const t = new Taint(m);
const te = m.hooks.exec!;
const tw = m.hooks.write!;
let pc = 0;
m.hooks.exec = (p) => { pc = p; visitExec(p); te(p); };
const qw = new Map<string, number>();
m.hooks.write = (a, v) => {
  tw(a, v);
  if (a >= 0x300 && a < 0x380) {
    const k = `${pc.toString(16)}/${m.prgOffset(pc).toString(16)}`;
    qw.set(k, (qw.get(k) ?? 0) + 1);
  }
};
const cam0 = camera(m.ram);
run.to(to);
const h = (v: number, w = 4) => v.toString(16).toUpperCase().padStart(w, '0');
console.log(`level ${n}, frames ${from}-${to}, camera ${cam0} → ${camera(m.ram)}: ${t.vramWrites.length} nametable writes`);
const byPc = new Map<number, typeof t.vramWrites>();
for (const w of t.vramWrites) (byPc.get(w.pcOffset) ?? byPc.set(w.pcOffset, []).get(w.pcOffset)!).push(w);
for (const [off, ws] of [...byPc].sort((a, b) => b[1].length - a[1].length)) {
  const o = new Map<string, number>();
  const fr = new Map<string, number>();
  const ad = new Map<string, number>();
  for (const w of ws) {
    const k = w.origin === 0 ? 'unknown' : `${w.origin < 0 ? 'imm' : 'data'}${isDerived(w.origin) ? '*' : ''} ${h(originOffset(w.origin) & ~0xff, 5)}`;
    o.set(k, (o.get(k) ?? 0) + 1);
    const f2 = w.readFrom < 0 ? '-' : h(w.readFrom & 0xfff0);
    fr.set(f2, (fr.get(f2) ?? 0) + 1);
    const a2 = h(w.address & 0xffe0);
    ad.set(a2, (ad.get(a2) ?? 0) + 1);
  }
  const top = (mm: Map<string, number>, k = 8) => [...mm].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => `${a}:${b}`).join(' ');
  console.log(`pc ${h(ws[0].pc)} (prg ${h(off, 5)}) ${ws.length} writes, ${new Set(ws.map((w) => w.frame)).size} frames`);
  console.log(`  origins ${top(o)}\n  read from ${top(fr)}\n  to ${top(ad, 10)}`);
}
console.log('queue $0300-$037F written by (pc/prg):', [...qw].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k}:${v}`).join(' '));
