/**
 * The game's scene cards ("SCENE 1 / FIRE! WE GOTTA GET APRIL OUT !!", PRG $25D52-$25F2x, letters =
 * code + 54) and the maps they open. The TAS presses through the cards and the game never reads
 * them, so: 30 frames before each change of the scene cell `$0042`, the run's state is kept, the
 * pads let go for 900 frames, and the card the game then reads (if any) is the one before that
 * scene; then the state is put back and the run goes on.
 *   node --experimental-strip-types --no-warnings src/experiments/scene-cards.ts
 */
import { Run } from '../run.ts';
import { prg } from '../level.ts';
import { loadRun, saveRun } from '../state-cache.ts';

const cards: { at: number; n: number; text: string }[] = [];
const dec = (v: number) => (v >= 0x0b && v <= 0x24 ? String.fromCharCode(v + 54) : v === 0 ? ' ' : v >= 1 && v <= 10 ? String(v - 1) : v === 0x50 ? '!' : v === 0x4e ? '’' : v === 0x3f ? '.' : '');
for (let i = 0x25d40; i < 0x25f30; i++) {
  if ([...'SCENE'].every((ch, k) => prg[i + k] === ch.charCodeAt(0) - 54)) {
    let text = '';
    for (let k = i; k < i + 80 && prg[k] !== 0xff && prg[k] !== 0xfc; k++) {
      if (prg[k] === 0xfe) (text += ' / '), (k += 2);
      else text += dec(prg[k]);
    }
    cards.push({ at: i, n: prg[i + 6] - 1, text: text.replace(/\s+/g, ' ').trim() });
  }
}
for (const c of cards) console.log(`card at PRG $${c.at.toString(16)}: ${c.text}`);

// The changes of $0042 in the run (STATUS §2).
const CHANGES = [5933, 7884, 15490, 23949, 32786, 41425, 48610, 52573, 64535, 77795, 91517];
const run = new Run();
const m = run.m;
let read: number | null = null;
m.hooks.read = (a) => {
  if (a < 0x8000) return;
  const o = m.prgOffset(a);
  const c = cards.find((k) => o >= k.at && o < k.at + 7);
  if (c) read = c.n;
};
for (const t of CHANGES) {
  run.to(t - 30);
  const kept = saveRun(run);
  const before = m.ram[0x42];
  read = null;
  // The pads let go: the run's frame counter past the movie's end gives no buttons.
  run.frame = 1e9;
  let after = before;
  for (let k = 0; k < 900 && read === null; k++) {
    m.frame(0, 0);
    after = m.ram[0x42];
  }
  console.log(`before the change on frame ${t} ($0042 ${before}): ${read === null ? 'no card' : `SCENE ${read}`}, $0042 then ${after}`);
  loadRun(run, kept);
  read = null;
}
