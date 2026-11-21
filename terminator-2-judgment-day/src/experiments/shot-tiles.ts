// §39: the T-800's shots (kind $01 in slots other than 0) as the drawer lays them — tile (base 0 -> R2), attribute,
// y — and slot 0's bank at the time; unskinned TAS. node --experimental-strip-types --no-warnings src/experiments/shot-tiles.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m; const r = m.ram;
const TILE = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((x) => x + 9));
let slot = 0; const seen = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (run.frame < a || m.peek(0x80c6) !== 0xa0) return;
  if (pc === 0x80c6) slot = m.cpu.x;
  else if (TILE.has(pc) && slot !== 0 && r[0x547 + slot] === Number(process.env.KIND ?? 1)) {
    const k = `frame ${(r[0x4a7 + slot] | (r[0x4a8 + slot] << 8)).toString(16)} base ${r[0x4c7 + slot].toString(16)} tile ${m.cpu.a.toString(16)} T-800 bank ${r[0xb3].toString(16)} D1 ${r[0xd1]}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
run.to(b);
for (const [k, n] of seen) console.log(k, 'x', n);
