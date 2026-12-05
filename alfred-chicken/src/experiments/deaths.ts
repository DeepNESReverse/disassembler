/**
 * Where an fm2 loses Alfred on this NES: the frames `$00C0` turns 0F (the death seen at 1156, 2914,
 * 3422 of the plain LEAD=1 conversion), the lives `$00A8`, and stills at given frames.
 *   node --experimental-strip-types --no-warnings src/experiments/deaths.ts <fm2> <until> [stills f,f,…] [outdir]
 */
import { mkdirSync } from 'node:fs';
import { player, still } from './movie-play.ts';

const [path, untilS, stillsS = '', out = 'runs/try/d'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const stills = new Set(stillsS.split(',').filter(Boolean).map(Number));
const p = player(path);
let c0 = 0;
const deaths: number[] = [];
p.to(Number(untilS), (f) => {
  const v = p.m.ram[0xc0];
  if (v === 0x0f && c0 !== 0x0f) deaths.push(f);
  c0 = v;
  if (stills.has(f)) still(p.m, `${out}/f-${String(f).padStart(5, '0')}.png`);
});
console.log(`${path}: deaths ${deaths.join(' ')}  lives $a8=${p.m.ram[0xa8]}`);
