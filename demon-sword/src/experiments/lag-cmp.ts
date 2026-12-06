/** Lag frames (no $4016 read) of several machine variants up to --until, and the first frames they differ. */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const until = Number(args[0] ?? 900);
const variants: Record<string, object> = JSON.parse(args[1] ?? '{"d512":{},"d514":{"dmaCycles":514}}');
const movie = readMovie();
const lags: Record<string, string> = {};
for (const [name, flags] of Object.entries(variants)) {
  const m = new Machine(romFile(), flags);
  let at = 0, read = false;
  m.hooks.read = (a) => { if (a === 0x4016) read = true; };
  m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
  let s = '';
  while (at <= until) { read = false; m.frame(m.nes.buttons); s += read ? '.' : 'L'; }
  lags[name] = s;
  console.log(name, 'lag', [...s].filter((c) => c === 'L').length);
}
const names = Object.keys(lags);
for (const n of names.slice(1)) {
  const a = lags[names[0]], b = lags[n];
  const diff: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
  console.log(`${names[0]} vs ${n}: ${diff.length} differ, first ${diff.slice(0, 10).join(',')}`);
}
