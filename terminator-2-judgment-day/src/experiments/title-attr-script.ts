// §40: the title's attributes — each call of the attribute painter ($CBB7, one 16x16 quadrant per call) with the
// palette ($0700), column/row ($0701/$0702) and where the screen script stood ($9F/$A0, the command bytes read
// by $CDDB "palette" and $CDB8 "move"). ZERO_FROM=1012 like the title capture.
//   node --experimental-strip-types --no-warnings src/experiments/title-attr-script.ts 900 1100
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m;
for (let f = 1012; f < run.pads.length; f++) run.pads[f] = 0;
const ram = (m as unknown as { ram: Uint8Array }).ram;
const out: string[] = [];
let lastCmd = '';
m.hooks.exec = (pc) => {
  if (run.frame < a) return;
  const ptr = ram[0x9f] | (ram[0xa0] << 8);
  if (pc === 0xcddb) lastCmd = `pal@${ptr.toString(16)}`;
  if (pc === 0xcdb8) lastCmd = `move@${ptr.toString(16)}`;
  if (pc === 0xcbb7) out.push(`${run.frame} p${ram[0x700]} c${ram[0x701]} r${ram[0x702]} ${lastCmd}`);
};
run.to(b);
// Grouped: runs of the same palette and script place.
let prev = ''; let n = 0; let first = '';
for (const l of out) { const k = l.split(' ').slice(1, 2).concat(l.split(' ').slice(4)).join(' '); if (k !== prev) { if (prev) console.log(first, `x${n}`); prev = k; n = 0; first = l; } n++; }
console.log(first, `x${n}`);
