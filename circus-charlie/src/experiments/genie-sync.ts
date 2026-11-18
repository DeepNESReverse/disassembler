/**
 * The codes act here as in FCEUX: a capture made with them on (capture.sh, CAPTURE_GENIE) set beside
 * this core with the same codes and the same pads, the whole RAM after every frame (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/genie-sync.ts <capture dir> CODE,CODE…
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { decode, gameGenie } from '../game-genie.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const [dir, list] = process.argv.slice(2);
const movie = readMovie(`${dir}/movie_capture.play.txt`);
const plain = readMovie();
const core = new Core(parseRom(romFile()));
gameGenie(core, list.split(',').map(decode));
let bad = 0, apart = 0;
for (let i = 0; i < movie.length; i++) {
  const f = movie[i];
  core.buttons = f.buttons;
  core.runFrame();
  let d = 0;
  for (let a = 0; a < 0x800; a++) if (core.ram[a] !== f.ram[a]) d++;
  if (d && bad++ < 3) console.log(`frame ${f.frame}: ${d} cells differ`);
  // How far the codes took FCEUX's own run from the plain one (so the test is not empty).
  if (plain[i] && plain[i].ram.some((v, a) => v !== f.ram[a])) apart++;
}
console.log(`${movie.length} frames: ${bad} differ from FCEUX with the codes; FCEUX's run with them differs from its plain run on ${apart}`);
