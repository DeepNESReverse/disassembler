/**
 * A movie for FCEUX to try a hack on (STATUS §12): fceux/hack/start-only.fm2's title presses (the
 * run's), then from frame `from` a button tapped — `A` every 16 frames, 2 down, 6 times (the jumps),
 * `B` 4 frames of 8 (the gun), `RB` the same with Right held (walking on, firing) — to `to`, then
 * nothing to `to` + 200.
 *   node --experimental-strip-types --no-warnings src/experiments/taps-fm2.ts <A|B|RB> <from> <to> <out.fm2>
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [button, from, to, out] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const lines = readFileSync('fceux/hack/start-only.fm2', 'utf8').split('\n');
const head = lines.filter((l) => !l.startsWith('|') && !l.startsWith('length') && l);
const rows = lines.filter((l) => l.startsWith('|')).slice(0, from);
// FCEUX's columns: RLDUTSBA.
const pad = (on: boolean, right: boolean) =>
  `|0|${right ? 'R' : '.'}.....${on && button !== 'A' ? 'B' : '.'}${on && button === 'A' ? 'A' : '.'}|........||`;
for (let f = from; f < to + 200; f++) {
  const t = f - from;
  const on = f < to && (button === 'A' ? t % 16 < 2 && t < 96 : t % 8 < 4);
  rows.push(pad(on, button === 'RB' && f < to));
}
writeFileSync(out, [...head, `length ${rows.length}`, ...rows, ''].join('\n'));
console.log(`${out}: ${rows.length} frames`);
