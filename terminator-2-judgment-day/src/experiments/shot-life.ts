// §39: around the T-800's shots — per frame: his mode $E8, his frame, and each shot (kind $01 in another slot):
// its frame, OAM y/tile/attr. Unskinned. node --experimental-strip-types --no-warnings src/experiments/shot-life.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m; const r = m.ram;
const TILE = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((x) => x + 9));
let slot = 0; let shots: number[] = [];
m.hooks.exec = (pc) => {
  if (run.frame < a - 1 || m.peek(0x80c6) !== 0xa0) return;
  if (pc === 0x80c6) slot = m.cpu.x;
  else if (TILE.has(pc) && slot !== 0 && r[0x547 + slot] === 0x01) shots.push(m.cpu.x);
};
run.to(a - 1);
for (let f = a; f <= b; f++) {
  shots = [];
  run.to(f);
  const hero = (r[0x4a7] | (r[0x4a8] << 8)).toString(16);
  const sy = (r[0x447] | (r[0x448] << 8)) - (r[0xc6] | (r[0xc7] << 8));
  const s = shots.map((x) => `y${r[0x200 + x]} t${r[0x201 + x].toString(16)} a${r[0x202 + x].toString(16)}`).join(' ');
  if (s || r[0xe8] !== 0) console.log(`${f} E8 ${r[0xe8].toString(16)} hero ${hero} feet ${sy} ${s}`);
}
