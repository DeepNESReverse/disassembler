/**
 * §39: the boss skin as a patch for FCEUX — the 27 drawer entries of the T-800 rewritten (MAP2, byte 2 = 7C)
 * -> out/boss-skin.ips and out/boss-skin.nes (the ~/roms copy patched; never published). In FCEUX also hold
 * RAM $04C7 = $C0 (Cheats: address 04C7, value C0): slot 0's tile base, so tiles 00-3F come from R5 (7B).
 *   SKIN=2 node --experimental-strip-types --no-warnings src/experiments/make-boss-skin.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { romFile } from '../rom.ts';
import { skinRom } from './skin-try.ts';

process.env.SKIN = '2';
const a = romFile(), b = skinRom();
const recs: number[] = [];
for (let i = 0; i < a.length; ) {
  if (a[i] === b[i]) { i++; continue; }
  let j = i;
  while (j < a.length && j - i < 0xffff && (a[j] !== b[j] || (j + 1 < a.length && a[j + 1] !== b[j + 1]))) j++;
  recs.push((i >> 16) & 255, (i >> 8) & 255, i & 255, ((j - i) >> 8) & 255, (j - i) & 255, ...b.subarray(i, j));
  i = j;
}
const ips = Uint8Array.from([...Buffer.from('PATCH'), ...recs, ...Buffer.from('EOF')]);
mkdirSync('out', { recursive: true });
writeFileSync('out/boss-skin.ips', ips);
writeFileSync('out/boss-skin.nes', b);
console.log(`out/boss-skin.ips ${ips.length} bytes, out/boss-skin.nes; differing bytes ${[...a].filter((v, i) => v !== b[i]).length}`);
