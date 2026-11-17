/**
 * The TAS made to play in FCEUX (its old PPU, the default) and on this NES: the pads given by the
 * game's pad reads, not by frames (STATUS §2).
 *
 * The game reads the pads only in its NMI (`$E801`), and its random numbers move on events, not on
 * frames (`$02E9-$02EB`). The emulators part only on how many frames a loader takes with the NMI
 * off — a `$2002` poll that wins or loses the race with the vblank by a cycle — and a frame with no
 * NMI reads no pad. So the n-th pad the game reads must be the TAS's n-th, whatever frame it falls
 * on. The reference — which movie frames read a pad — is a capture that plays the TAS as made:
 * FCEUX's new PPU (`--newppu 1`) does through the title and the first levels, where the old one
 * sits on the title. `EDITS` corrects the reference where it too goes wrong: `frame:+k` says the
 * TAS's emulator had k more frames without a read after that reference frame (−k fewer).
 *
 *   node --experimental-strip-types --no-warnings src/resync.ts <reference capture> <out.fm2> [EDITS=f:+k,…]
 *
 * Out: the .fm2 with one row per frame of this NES (= FCEUX's old PPU), and each read's pads moved
 * to the frame it happens on here.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readMovie } from './movie.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { FM2_PUBLISHED as FM2 } from './run.ts';

const [refPath = 'fceux/movie_capture.newppu.play.txt', outPath = 'fceux/xtremal93-punisher-the.fceux.fm2'] = process.argv.slice(2);
const edits = (process.env.EDITS ?? '')
  .split(',')
  .filter(Boolean)
  .map((e) => e.split(':').map(Number))
  .sort((a, b) => a[0] - b[0]);
const movie = readMovie(FM2);
const total = movie.pads.length - 1;

// The reference's frames that read a pad (its `f` lines: frame, pad, lagged), with the edits.
const reads: number[] = [];
for (const line of readFileSync(refPath, 'utf8').split('\n')) {
  if (line[0] !== 'f') continue;
  const [, f, , lag] = line.split(' ');
  if (lag === '0') reads.push(Number(f));
}
// An edit `f:+k` moves every read after frame f k frames later (the TAS's emulator went k more
// frames without one there), `f:-k` k frames earlier.
let readFrames = reads;
for (const [f, k] of edits) readFrames = readFrames.map((r) => (r > f ? r + k : r));
// Past the reference's end, every frame reads.
for (let f = (readFrames.at(-1) ?? 0) + 1; readFrames.length < total; f++) readFrames.push(f);

const m = new Machine(romFile());
let readsDone = 0;
let readThisFrame = false;
m.hooks.write = (a, v) => {
  if (a === 0x4016 && v & 1) readThisFrame = true;
};
// Movie frames 1 and 2 end before this NES's first line 241 (run.ts FIRST): nothing reads them.
const out: [number, number][] = [
  [0, 0],
  [0, 0],
];
let frame = 2; // the movie frame the last line 241 ended
let lagHere = 0;
m.nes.beforeVblank = () => {
  if (frame > 2) {
    if (readThisFrame) readsDone++;
    else lagHere++;
  }
  readThisFrame = false;
  frame++;
  const f = readFrames[readsDone];
  const pads: [number, number] = f !== undefined ? [movie.pads[f] ?? 0, movie.pad2[f] ?? 0] : [0, 0];
  out.push(pads);
  m.nes.buttons = pads[0];
  m.nes.buttons2 = pads[1];
};
while (readsDone < readFrames.length && readFrames[readsDone] <= total) m.frame(m.nes.buttons);
const lagRef = (readFrames.at(-1) ?? 0) - readFrames.length;

const row = (p: number) => [...'RLDUTSBA'].map((c, i) => (p & (1 << (7 - i)) ? c : '.')).join('');
const head = readFileSync(FM2, 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('|') && !l.startsWith('length') && !l.startsWith('comment converted'));
head.push(
  `comment resynced by src/resync.ts from ${refPath.split('/').pop()}${edits.length ? ` with EDITS=${process.env.EDITS}` : ''}: the pads by the game's reads, for FCEUX's old PPU`,
  `length ${out.length}`,
);
writeFileSync(outPath, head.join('\n') + '\n' + out.map(([a, b]) => `|0|${row(a)}|${row(b)}||`).join('\n') + '\n');
console.log(`${out.length} frames (${readsDone} reads, ${lagHere} frames without one here; the reference ${lagRef}) -> ${outPath}`);
