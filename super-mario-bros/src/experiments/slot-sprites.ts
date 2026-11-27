// A slot's window of the sprite page as the NMI sends it on a frame (STATUS §13): the six entries
// from `$06E5,X` and the slot's own place on screen, to tell its sprites from others drawn there.
//   node --experimental-strip-types --no-warnings src/experiments/slot-sprites.ts <frame> [slot]
import { Run } from '../run.ts';

const [f, only] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
let snap: Uint8Array | null = null;
m.hooks.write = (a, v) => {
  if (a === 0x4014 && v === 2 && run.frame + 1 === f) snap = m.ram.slice();
};
run.to(f);
const r = snap ?? m.ram;
const cam = r[0x71a] * 256 + r[0x71c];
for (let s = 0; s < 6; s++) {
  if (only !== undefined && s !== only) continue;
  if (!r[0x0f + s]) continue;
  const off = r[0x6e5 + s];
  console.log(`slot ${s}: kind $${r[0x16 + s].toString(16)} screen x ${r[0x6e + s] * 256 + r[0x87 + s] - cam} y ${r[0xcf + s]}; floating number at $${(0x200 + r[0x6e5 + s]).toString(16)}…`);
  for (let k = 0; k < 8; k++) {
    const i = off + k * 4;
    console.log(`   $${(0x200 + i).toString(16)}: x ${r[0x203 + i]} y ${r[0x200 + i]} tile $${r[0x201 + i].toString(16)} attr $${r[0x202 + i].toString(16)}`);
  }
}
for (const a of [0x6e4, 0x6e5, 0x6e6, 0x6e7, 0x6e8, 0x6e9, 0x6ea, 0x6eb, 0x6ec, 0x6ed, 0x6ee, 0x6ef, 0x6f0, 0x6f1]) process.stdout.write(`$${a.toString(16)}=${r[a].toString(16)} `);
console.log();
