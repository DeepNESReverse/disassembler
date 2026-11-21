// §39: who writes the sprite palette copy $0119-$011B and who reads it (the upload to the PPU), per frame, around
// a level's start. node --experimental-strip-types --no-warnings src/experiments/pal-flow.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m; const r = m.ram;
let pc0 = 0; const w = new Map<string, number>(), rd = new Map<string, number>();
m.hooks.exec = (pc) => { pc0 = pc; };
m.hooks.write = (ad, v) => { if (run.frame >= a && ad >= 0x119 && ad <= 0x11b) { const k = `${pc0.toString(16)}`; w.set(k, (w.get(k) ?? 0) + 1); } };
m.hooks.read = (ad) => { if (run.frame >= a && ad >= 0x119 && ad <= 0x11b) { const k = `${pc0.toString(16)}`; rd.set(k, (rd.get(k) ?? 0) + 1); } };
let last = '';
for (let f = a; f <= b; f++) { run.to(f); const p = Array.from(r.subarray(0x118, 0x11c), (v) => v.toString(16).padStart(2, '0')).join(' '); if (p !== last) { console.log(f, 'pal2', p); last = p; } }
console.log('writers', [...w].map(([k, n]) => `${k} x${n}`).join(', '));
console.log('readers', [...rd].map(([k, n]) => `${k} x${n}`).join(', '));
