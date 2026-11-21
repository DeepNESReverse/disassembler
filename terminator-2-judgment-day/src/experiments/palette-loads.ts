// Every palette load ($D109: slot in X, the palette's offset into the table at $D14D in $06FA/$06FB once $D389 has
// worked it out — read at $D114), with the area, over the given frames.
//   node --experimental-strip-types --no-warnings src/experiments/palette-loads.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m; const r = m.ram;
let slot = -1; const seen = new Map<string, number[]>();
m.hooks.exec = (pc) => {
  if (run.frame < a) return;
  if (pc === 0xd109 && m.peek(0xd109) === 0x8a) slot = m.cpu.x;
  else if (pc === 0xd114 && m.peek(0xd114) === 0xad) {
    const off = r[0x6fa] | (r[0x6fb] << 8), at = 0xd14d + off;
    const bytes = [0, 1, 2, 3].map((k) => m.peek(at + k).toString(16).padStart(2, '0')).join(' ');
    const k = `table $${at.toString(16)} (${bytes})`;
    const l = seen.get(k) ?? []; if (l.length < 6) l.push(run.frame); seen.set(k, l);
    if (run.frame >= Number(process.env.SHOW_FROM ?? 1000) && run.frame <= Number(process.env.SHOW_TO ?? 1015)) console.log(`${run.frame}: slot ${slot} <- ${k}`);
  }
};
run.to(b);
console.log('--- all loads:');
for (const [k, l] of seen) console.log(k, 'at', l.join(','));
