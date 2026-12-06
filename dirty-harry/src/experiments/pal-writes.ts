/**
 * Who writes the PPU palette ($3F00-$3F1F) between two frames of our pad script: the PC of each $2007
 * write that lands there (the address tracked from $2006 pairs and $2000's increment), with the RAM
 * cell the value was last read from (an `LDA abs,Y`/`LDA (zp),Y` source).
 *   node --experimental-strip-types --no-warnings src/experiments/pal-writes.ts <from> <to> [--pin 6dd=50,…]
 */
import { Run } from '../../libs/kit/src/run.ts';

const a = process.argv.slice(2);
const [from, to] = [Number(a[0]), Number(a[1])];
const run = new Run();
const opt = (k: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
for (const p of (opt('--pin') ?? '').split(',').filter(Boolean)) {
  const [c, v] = p.split('=');
  run.m.pins.set(parseInt(c, 16), parseInt(v, 16));
}
run.to(from);
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
let pc = 0, latch = 0, addr = 0, inc = 1, lastRead = -1;
m.hooks.exec = (p) => { pc = p; };
m.hooks.read = (ad) => {
  if (ad === 0x2002) latch = 0;
  else if (ad < 0x2000 || ad >= 0x4020) lastRead = ad;
};
const seen = new Map<string, number>();
m.hooks.write = (ad, v) => {
  if (ad === 0x2000) inc = v & 4 ? 32 : 1;
  else if (ad === 0x2006) { addr = latch ? (addr & 0xff00) | v : ((v & 0x3f) << 8) | (addr & 0xff); latch ^= 1; }
  else if (ad === 0x2007) {
    if (addr >= 0x3f00) {
      const k = `pc ${h(pc)} from ${lastRead >= 0 ? h(lastRead) : '?'}`;
      if (!seen.has(k)) console.log(`frame ${run.frame + 1}: $${h(addr)} = ${h(v, 2)} ${k}`);
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    addr = (addr + inc) & 0x3fff;
  }
};
run.to(to);
for (const [k, n] of seen) console.log(`${k}: ${n} writes`);
