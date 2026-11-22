/**
 * Stills of a hack set at work: the game and the game with the set at the frames given, from the
 * run (or a zone started from the title, `--zone z`), pads as hack-try.ts's → runs/hack-still/.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-still.ts <set> <frame,…> [--zone z] [--pads n:b,…] [--from f]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const set = args[0];
const frames = args[1].split(',').map(Number);
const zone = opt('--zone');
const script = opt('--pads');
const from = Number(opt('--from') ?? 240);
mkdirSync('runs/hack-still', { recursive: true });
for (const on of [false, true]) {
  const run = new Run();
  if (zone !== undefined) for (let f = 85; f < run.pads.length; f++) run.pads[f] = 0;
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f] = b;
    }
  }
  run.to(Math.min(84, frames[0]));
  gameGenie(run.m, [...(zone !== undefined ? [{ address: 0xc60b, value: Number(zone), compare: 0 }] : []), ...(on ? SETS[set].codes ?? [] : [])]);
  for (const f of frames) {
    run.to(f);
    writeFileSync(`runs/hack-still/${set}-${on ? 'on' : 'off'}-${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
console.log(`runs/hack-still/${set}-{off,on}-{${frames.join(',')}}.png`);
