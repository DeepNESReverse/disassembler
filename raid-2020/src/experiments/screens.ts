/**
 * Where does each screen start? Plays a pad script from power-on and prints the frames where the
 * background palette changes (each screen of the game has its own), with the pad of that frame.
 *   screens.ts "<script>" [to]
 */
import { newMachine, padScript } from './pad.ts';

const [script, toArg] = process.argv.slice(2);
const pads = padScript(script);
const to = Number(toArg ?? pads.length);
const m = newMachine();
let last = '';
const hex = (a: Uint8Array) => [...a].map((v) => v.toString(16).padStart(2, '0')).join('');
for (let f = 0; f < to; f++) {
  m.frame(pads[f] ?? 0);
  const p = hex(m.ppu.palette.subarray(0, 16));
  if (p !== last) console.log(`frame ${m.nes.frame} (pad ${pads[f - 1] ?? 0}): bg palette ${p}`);
  last = p;
}
