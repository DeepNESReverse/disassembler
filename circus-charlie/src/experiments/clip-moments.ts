/**
 * The moments a clip is cut around (src/hacks.ts): from a run frame, a pad held, with no codes —
 * each frame Charlie's state `$0F` changes, the phase `$0000` changes, and the lives `$0060` change,
 * as movie frame numbers.
 *   node --experimental-strip-types --no-warnings src/experiments/clip-moments.ts <from> <pad> <frames>
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const [from, pad, frames] = process.argv.slice(2).map(Number);
const movie = readMovie();
const core = new Core(parseRom(romFile()));
for (let i = 0; i < from; i++) {
  core.buttons = movie[i].buttons;
  core.runFrame();
}
let s = [core.ram[0x0f], core.ram[0x00], core.ram[0x60]];
for (let f = from + 1; f <= from + frames; f++) {
  core.buttons = pad;
  core.runFrame();
  const now = [core.ram[0x0f], core.ram[0x00], core.ram[0x60]];
  const names = ['$0F', '$00', 'lives'];
  const d = now.map((v, i) => (v !== s[i] ? `${names[i]} ${s[i]}→${v}` : '')).filter(Boolean);
  if (d.length) console.log(`frame ${f}: ${d.join(', ')}`);
  s = now;
}
