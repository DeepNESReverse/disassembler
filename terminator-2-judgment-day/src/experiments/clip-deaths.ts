/**
 * A clip's moment checked (STATUS §28): from `start`, facing right, B every 12 frames, the cheats
 * named on — where the T-800 stands on the screen, and each enemy of the kinds `want` that dies (made
 * `$08`), on which frame and where.
 *   node --experimental-strip-types --no-warnings src/experiments/clip-deaths.ts <start> <frames> <want hex,…> <cheats,…>
 */
import { readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { Run } from '../run.ts';

const [S, L] = process.argv.slice(2, 4).map(Number);
const want = process.argv[4].split(',').map((h) => parseInt(h, 16));
const ids = process.argv[5].split(',');
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
const m = run.m;
for (let i = 0; i < L + 2; i++) run.pads[S + i] = i < 2 ? 128 : i % 12 < 2 ? 2 : 0;
run.to(S);
new Cheats(m as never).set(file.cheats.filter((c) => ids.includes(c.id)));
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const ev: string[] = [];
let ys = new Set<number>();
for (let f = S + 1; f <= S + L; f++) {
  const b = [...Array(15)].map((_, i) => m.ram[0x547 + 2 * i + 2]);
  run.to(f);
  ys.add(w(0x447) - w(0xc6));
  for (let i = 0; i < 15; i++) {
    const s = 2 * i + 2;
    if (want.includes(b[i]) && m.ram[0x547 + s] === 8) ev.push(`${f}: dies at screen ${w(0x427 + s) - w(0xc4) - 16}, ${w(0x447 + s) - w(0xc6)}`);
  }
}
console.log(`T-800 screen y ${[...ys].join(',')}, x now ${w(0x427) - w(0xc4) - 16}`);
console.log(ev.join('\n') || 'no deaths');
