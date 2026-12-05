/**
 * Which instructions lead to a write of a value (to RAM or a register) between two movie frames:
 * the last N instructions (PRG offset, A X Y) and the data reads before each matching write.
 *   node --experimental-strip-types --no-warnings src/experiments/trace-value.ts <from> <to> <value hex> [N 30] [max hits 3] [--addr hex]
 */
import { Run } from '../../libs/kit/src/run.ts';

const args = process.argv.slice(2);
const addrAt = args.indexOf('--addr');
const onlyAddr = addrAt >= 0 ? parseInt(args.splice(addrAt, 2)[1], 16) : -1;
const [from, to] = [Number(args[0]), Number(args[1])];
const value = parseInt(args[2], 16);
const N = Number(args[3] ?? 30);
const maxHits = Number(args[4] ?? 3);
const run = new Run();
run.to(from);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const ring: string[] = [];
let reads: string[] = [];
let hits = 0;
m.hooks.exec = (pc) => {
  const c = m.cpu as unknown as { a: number; x: number; y: number };
  const off = pc >= 0x8000 ? h(m.prgOffset(pc), 5) : 'ram  ';
  ring.push(`${off} $${h(pc, 4)} A=${h(c.a)} X=${h(c.x)} Y=${h(c.y)}${reads.length ? '  reads ' + reads.join(',') : ''}`);
  reads = [];
  if (ring.length > N) ring.shift();
};
m.hooks.read = (a, v) => {
  if (a >= 0x8000 || a < 0x800) reads.push(`${h(a, 4)}${a >= 0x8000 ? '[' + h(m.prgOffset(a), 5) + ']' : ''}=${h(v)}`);
};
m.hooks.write = (a, v) => {
  if (v !== value || hits >= maxHits) return;
  if (onlyAddr >= 0 && a !== onlyAddr) return;
  if (onlyAddr < 0 && a === 0x2007 && false) return;
  hits++;
  console.log(`== frame ${run.frame + 1}: write ${h(v)} to $${h(a, 4)}${a === 0x2007 ? ' (PPU ' + h(m.vramAddress, 4) + ')' : ''}`);
  for (const l of ring) console.log('  ' + l);
  console.log('  (this instruction) reads ' + reads.join(','));
};
run.to(to);
