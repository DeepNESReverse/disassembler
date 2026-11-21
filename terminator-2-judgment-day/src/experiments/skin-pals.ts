// §39: which sprite palette each object uses per scene (attribute & 3 at the lay routines' STA $0202,X), and the
// sprite palettes ($0110-$011F) seen in each scene. Unskinned TAS.
//   node --experimental-strip-types --no-warnings src/experiments/skin-pals.ts [from] [to]
import { Run } from '../run.ts';
const [a, b] = [Number(process.argv[2] ?? 1529), Number(process.argv[3] ?? 8474)];
const run = new Run(); const m = run.m; const r = m.ram;
const ATTR = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac]);
let slot = 0;
const use = new Map<string, Set<number>>(); const pals = new Map<string, Set<string>>();
const scene = () => `D1=${r[0xd1]}`;
m.hooks.exec = (pc) => {
  if (run.frame < a || m.peek(0x80c6) !== 0xa0) return;
  if (pc === 0x80c6) slot = m.cpu.x;
  else if (ATTR.has(pc)) { const k = `${scene()} | kind ${r[0x547 + slot].toString(16).padStart(2, '0')}`; let s = use.get(k); if (!s) use.set(k, (s = new Set())); s.add(m.cpu.a & 3); }
};
while (run.frame < b) { run.to(run.frame + 1); if (run.frame >= a) { const k = scene(); let s = pals.get(k); if (!s) pals.set(k, (s = new Set())); s.add(Array.from(r.subarray(0x110, 0x120), (v) => v.toString(16).padStart(2, '0')).join(' ')); } }
for (const [k, s] of [...use].sort()) console.log(k, '-> palettes', [...s].sort().join(' '));
for (const [k, s] of [...pals].sort()) console.log(k, [...s].slice(0, 4).join(' | '), s.size > 4 ? `(+${s.size - 4})` : '');
