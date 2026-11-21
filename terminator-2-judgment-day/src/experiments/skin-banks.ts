/**
 * §39: the CHR bank cache $B1-$B6 (-> R0-R5 at $D000) and the tiles of the OAM page at some frames, the plain
 * run (bar boss on screen at 8 500) and the skin run (1 530, 1 607, 1 725) — do the boss's tiles span two 1 KB banks?
 *   node --experimental-strip-types --no-warnings src/experiments/skin-banks.ts
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { skinRom } from './skin-try.ts';

const show = (run: Run, f: number, tag: string) => {
  run.to(f);
  const r = run.m.ram;
  const banks = [0xb1, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6].map((a) => r[a].toString(16)).join(' ');
  const tiles: string[] = [];
  for (let i = 0; i < 256; i += 4) if (r[0x200 + i] < 0xef) tiles.push(`${r[0x203 + i]},${r[0x200 + i]}:${r[0x201 + i].toString(16)}`);
  console.log(`${tag} ${f}: B1-B6 ${banks} | x,y:tile ${tiles.join(' ')}`);
};
const skin = new Run(new Machine(skinRom()));
for (const f of [1530, 1607, 1725]) show(skin, f, 'skin');
const plain = new Run(new Machine(romFile()));
show(plain, 1530, 'plain');
show(plain, 8500, 'plain');
