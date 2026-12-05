/**
 * Which of the movie's presses the game reads: per frame, the bits read from `$4016` (A first), and
 * the rows whose press came and went without a read — a lag or skipped frame under a short press.
 *   node --experimental-strip-types --no-warnings src/experiments/pad-seen.ts <fm2> <from> <to> [--all]
 */
import { player } from './movie-play.ts';

const a = process.argv.slice(2);
const [path, fromS, toS] = a;
const from = Number(fromS);
const to = Number(toS);
const p = player(path);
let bits = 0;
let n = 0;
p.m.hooks.read = (addr, v) => {
  if (addr === 0x4016) {
    if (n < 8) bits |= (v & 1) << n;
    n++;
  }
};
const seen: (number | null)[] = [];
p.to(to, (f) => {
  seen[f] = n ? bits : null;
  bits = 0;
  n = 0;
});
const name = (b: number) => [...'ABsSUDLR'].map((c, i) => (b >> i) & 1 ? c : '.').join('');
// the movie's pad in the game's order: player pads are bits A=0 … R=7 (movie.ts)
let line = '';
for (let f = from; f <= to; f++) {
  const want = p.pads[f] ?? 0;
  const got = seen[f];
  if (a.includes('--all') || want !== (got ?? -1)) line += `${f}:${name(want)}/${got === null ? 'lag' : name(got!)} `;
}
console.log(line);
