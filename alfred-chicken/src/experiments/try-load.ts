/**
 * Does loadLevel(n) load level n? Prints $AB, the theme $1A, $23/$24, the map pointer $25/$26, the
 * bank $AC against the header, and saves the picture: runs/load/level-<n>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/try-load.ts 0 1 2 …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { level } from '../level.ts';
import { loadLevel } from '../load-level.ts';

mkdirSync('runs/load', { recursive: true });
const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
for (const n of process.argv.slice(2).map(Number)) {
  const l = level(n);
  const { ram, snap } = loadLevel(n);
  writeFileSync(`runs/load/level-${n}.png`, encodePng(snap.pixels, WIDTH, HEIGHT, 1));
  const ok = ram[0xab] === n && ram[0x1a] === l.theme && (ram[0x25] | (ram[0x26] << 8)) === l.map && ram[0xac] === l.bank;
  console.log(`level ${n}: $AB ${h(ram[0xab])} $1A ${h(ram[0x1a])}/${h(l.theme)} $23 ${ram[0x23]}/${l.width} $24 ${ram[0x24]}/${l.height} $AC ${ram[0xac]}/${l.bank} ${ok ? 'ok' : 'DIFFERS'}`);
}
