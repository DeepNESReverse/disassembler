// §42: when the game itself writes the attribute tables ($23C0-$23FF, $27C0-$27FF) — the address set through $2006,
// then how many $2007 bytes follow — with the frame and the banks. The stop-hand's zones are sent over the game's;
// a later write of the game's (Start skipping the script) would put its own colours back.
//   node --experimental-strip-types --no-warnings src/experiments/attr-writes.ts [from] [to] [start]
import { Run } from '../run.ts';

const [from, to, start] = [Number(process.argv[2] ?? 12440), Number(process.argv[3] ?? 12800), Number(process.argv[4] ?? 0)];
const run = new Run(), m = run.m;
for (let f = from; f < Math.max(to + 10, run.pads.length); f++) run.pads[f] = start && (f - from) % start < 2 && f > from + 30 ? 0x08 : 0;
let latch = 0, hi = 0, addr = 0, inc = 1, open: { a: number; n: number } | null = null;
const log: string[] = [];
const close = () => { if (open) log.push(`${run.frame}: $${open.a.toString(16)} × ${open.n} (banks ${m.ram[0xb1].toString(16)} ${m.ram[0xb2].toString(16)})`); open = null; };
m.hooks.write = (a, v) => {
  if (a === 0x2000) inc = v & 4 ? 32 : 1;
  if (a === 0x2006) { if (latch === 0) hi = v; else { addr = (hi << 8) | v; close(); } latch ^= 1; }
  if (a === 0x2002 || a === 0x2005) { /* (the latch: $2002 reads reset it; writes to $2005 share it) */ if (a === 0x2005) latch ^= 1; }
  if (a === 0x2007) {
    const att = (addr & 0x3ff) >= 0x3c0 && addr >= 0x2000 && addr < 0x3000;
    if (att) { if (!open) open = { a: addr, n: 0 }; open.n++; }
    addr = (addr + inc) & 0x3fff;
  }
};
m.hooks.read = (a) => { if (a === 0x2002) latch = 0; };
run.to(from - 1);
for (let f = from; f <= to; f++) {
  run.to(f); close();
  // (per frame: the bytes each table took)
  const per = new Map<string, number>();
  for (const l of log.splice(0)) { const [, a, n] = l.match(/\$(2[37])[0-9a-f]{2} × (\d+)/)!; per.set(a, (per.get(a) ?? 0) + Number(n)); }
  if (per.size) console.log(`${f}: ${[...per].map(([a, n]) => `$${a}C0 table ${n} bytes`).join(', ')} (banks ${m.ram[0xb1].toString(16)} ${m.ram[0xb2].toString(16)}, nt ${m.ram[0x78] & 3})`);
}
