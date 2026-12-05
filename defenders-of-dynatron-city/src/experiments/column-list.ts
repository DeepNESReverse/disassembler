/**
 * Probe: the `$B8/$B9` list read by `$D28E` (fixed bank): who calls it, the PRG bank it is read from,
 * the list's bytes, and what `$0100-$011F` holds.
 *   node --experimental-strip-types --no-warnings src/experiments/column-list.ts <from> <to>
 */
import { Run } from '../../libs/kit/src/run.ts';
const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
const seen = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (pc === 0xd28e || pc === 0xd29e) {
    const ret = m.ram[0x100 + m.cpu.sp + 1] | (m.ram[0x100 + m.cpu.sp + 2] << 8);
    const p = m.ram[0xb8] | (m.ram[0xb9] << 8);
    const k = `${h(pc, 4)} from ${h(ret + 1, 4)} A=${h(m.cpu.a)} list ${h(p, 4)} prg ${h(m.prgOffset(p), 5)}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
run.to(to);
for (const [k, n] of seen) console.log(n, k);
const r = m.ram;
console.log('$80', h(r[0x80]), '$15/$16', r[0x15], r[0x16], 'cam', r[0x14], r[0x13]);
console.log('0100:', [...r.subarray(0x100, 0x120)].map((b) => h(b)).join(' '));
const p = r[0xb8] | (r[0xb9] << 8);
console.log('list:', Array.from({ length: 48 }, (_, i) => h(m.peek(p + i))).join(' '));
