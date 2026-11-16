// Level 1 shot test (STATUS §19, §20): from a frame, B tapped standing with Cyberdyne's gun at power 6,
// src/shots-hurt.ts installed; the enemy's slot $1E (health $04E7, state $05A8) frame by frame.
//   node --experimental-strip-types --no-warnings src/experiments/boss-check.ts [from]
import { Run } from '../run.ts';
import { shotsHurt } from '../shots-hurt.ts';
const from = Number(process.argv[2] ?? 8480);
const run = new Run();
for (let i = 0; i < 900; i++) run.pads[from + i] = i % 12 < 2 ? 2 : 0;
run.to(from);
const m = run.m;
const hits: string[] = [];
shotsHurt(m, (x, boss) => hits.push(`${run.frame + 1}${boss ? ' boss' : ''} hp ${m.ram[0x4e7 + x]}`));
let last = '';
for (let f = from + 1; f <= from + 900; f++) {
  m.ram[0xe9] = 1; m.ram[0xea] = 6; m.ram[0xeb] = 56;
  run.to(f);
  const k = `boss 0547=${m.ram[0x547 + 0x1e].toString(16)} hp=${m.ram[0x4e7 + 0x1e]} state=${m.ram[0x5a8 + 0x1e].toString(16)} player=${m.ram[0x427] | (m.ram[0x428] << 8)} boss x=${m.ram[0x427 + 0x1e] | (m.ram[0x428 + 0x1e] << 8)} energy=${m.ram[0x741]}`;
  if (k !== last) console.log(f, k);
  last = k;
}
console.log(hits.join(' | '));
