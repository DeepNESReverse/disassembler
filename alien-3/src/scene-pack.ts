/**
 * The game's own screens between the levels' play (the title, the briefings, the cards, the
 * tallies, the fades) for the maps page's cutscenes: Randil's TAS captured in FCEUX with the PPU's
 * memory (`CAPTURE_PPU=1 capture.sh … fceux/ppu`: movie_capture.lua's `n` lines), because this take
 * holds only the RAM the field is drawn from (src/take-pack.ts) and the game cannot be replayed
 * here (STATUS §21).
 *
 * Per movie frame f the state the page draws a screen from, as the frame ends in FCEUX:
 *   0 PPUCTRL  1 PPUMASK  2 scroll x  3 scroll y (the last $2005 pair; $2006 writes take the toggle)
 *   4-11 the 1 KB CHR bank in each slot $0000-$1FFF (MMC3: R0-R5 and the A12 inversion, $8000/$8001)
 *   12-267 the sprite page ($0200-$02FF, sent by the NMI)   268-299 the palette ($3F00-$3F1F)
 *   300-4395 the nametables ($2000-$2FFF)
 * Only the frames the page cuts are kept: outside the levels' spans (take-player.js: from the
 * player's first move after $A8 changes to his last before the next level) or faded to black.
 *
 * Out: out/levels/take/randil-scenes.bin.gz — "A3SC", u32 runs, then per run of frames in a row:
 * u32 first frame, u32 count, the whole state of its first frame (SIZE bytes), then for each frame
 * after it u16 count, count × (u16 index, u8 value) changed.
 *   node --experimental-strip-types --no-warnings src/scene-pack.ts [capture] [out]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';

export const SIZE = 4396;
const OAM = 12, PAL = 268, NT = 300;
const [src = 'fceux/ppu/movie_capture.play.txt', out = 'out/levels/take/randil-scenes.bin.gz'] = process.argv.slice(2);

// The frames the page plays as the level's (take-player.js load(), the same rules).
const take = gunzipSync(readFileSync('out/levels/take/randil.bin.gz'));
const frames = take.readUInt32LE(4), nCells = take.readUInt16LE(8);
const cells = Array.from({ length: nCells }, (_, i) => take.readUInt16LE(10 + 2 * i));
const at = (a: number) => cells.indexOf(a);
const s = new Uint8Array(nCells);
const level = new Uint8Array(frames), posAt: string[] = [], dark = new Uint8Array(frames);
const P = [0x420, 0x440, 0x460, 0x480].map(at), BG = Array.from({ length: 16 }, (_, i) => at(0x785 + i));
const black = (c: number) => (c & 0x0f) >= 0x0e || (c & 0x2f) === 0x0d;
for (let f = 0, o = 10 + 2 * nCells; f < frames; f++) {
  const count = take.readUInt16LE(o);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[take.readUInt16LE(o)] = take[o + 2];
  level[f] = s[at(0xa8)];
  posAt.push(P.map((i) => s[i]).join());
  dark[f] = BG.every((i) => black(s[i])) ? 1 : 0;
}
const starts: [number, number][] = [];
for (let f = 0, lv = -1; f < frames; f++) if (level[f] !== lv) starts.push([(lv = level[f]), f]);
const play = new Uint8Array(frames);
starts.forEach(([l, a], i) => {
  if (l >= 12) return;
  const b = (starts[i + 1]?.[1] ?? frames) - 1;
  let st = a, e = b;
  while (st < b && posAt[st + 1] === posAt[a]) st++;
  while (e > st && posAt[e] === posAt[e - 1]) e--;
  st = Math.min(st + 1, b);
  for (let f = st; f <= e; f++) if (!dark[f]) play[f] = 1;
});

// The capture, frame by frame: RAM (the sprite page), the mapper and PPU register writes, the PPU's memory.
const state = new Uint8Array(SIZE);
const ram = new Uint8Array(0x800);
const R = new Uint8Array(8);
let select = 0, toggle = 0;
const slots = () => {
  const two = [R[0] & 0xfe, (R[0] & 0xfe) | 1, R[1] & 0xfe, (R[1] & 0xfe) | 1], one = [R[2], R[3], R[4], R[5]];
  return select & 0x80 ? [...one, ...two] : [...two, ...one];
};
const runs: Buffer[] = [];
let nRuns = 0;
let run: { first: number; count: number; parts: Buffer[]; prev: Uint8Array } | null = null;
const flush = () => {
  if (!run) return;
  const head = Buffer.alloc(8);
  head.writeUInt32LE(run.first, 0);
  head.writeUInt32LE(run.count, 4);
  runs.push(head, ...run.parts);
  nRuns++;
  run = null;
};
let f = -1;
const endFrame = () => {
  if (f < 0 || f >= frames) return;
  state.set(slots(), 4);
  state.set(ram.subarray(0x200, 0x300), OAM);
  if (play[f]) return flush();
  if (!run || run.first + run.count !== f) {
    flush();
    run = { first: f, count: 1, parts: [Buffer.from(state)], prev: state.slice() };
    return;
  }
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== run.prev[i]) diff.push(i);
  const b = Buffer.alloc(2 + 3 * diff.length);
  b.writeUInt16LE(diff.length, 0);
  diff.forEach((i, k) => (b.writeUInt16LE(i, 2 + 3 * k), (b[4 + 3 * k] = state[i])));
  run.parts.push(b);
  run.prev.set(state);
  run.count++;
};
for (const line of readFileSync(src, 'utf8').split('\n')) {
  const kind = line[0], body = line.slice(2);
  if (kind === 'f') {
    endFrame();
    // Capture line `f n` is movie frame n; the take's frames are indexed from its first line, also
    // `f 1` (fceux/tas_take.lua): index n - 1.
    f = Number(body.split(' ')[0]) - 1;
    toggle = 0;
  } else if (kind === 'r') {
    for (let i = 0; i < body.length; i += 6) ram[parseInt(body.slice(i, i + 4), 16)] = parseInt(body.slice(i + 4, i + 6), 16);
  } else if (kind === 'm') {
    for (let i = 0; i < body.length; i += 6) {
      const a = parseInt(body.slice(i, i + 4), 16), v = parseInt(body.slice(i + 4, i + 6), 16);
      if (a === 0x2000) state[0] = v;
      else if (a === 0x2001) state[1] = v;
      else if (a === 0x2005) (state[2 + toggle] = v), (toggle ^= 1);
      else if (a === 0x2006) toggle ^= 1;
      else if (a >= 0x8000 && a < 0xa000) {
        if (a & 1) R[select & 7] = v;
        else select = v;
      }
    }
  } else if (kind === 'n') {
    for (let i = 0; i < body.length; i += 5) {
      const a = parseInt(body.slice(i, i + 3), 16), v = parseInt(body.slice(i + 3, i + 5), 16);
      if (a >= 0xf00) state[PAL + (a - 0xf00)] = v;
      else state[NT + a] = v;
    }
  }
}
endFrame();
flush();
const head = Buffer.alloc(8);
head.write('A3SC', 0, 'latin1');
head.writeUInt32LE(nRuns, 4);
const raw = Buffer.concat([head, ...runs]);
writeFileSync(out, gzipSync(raw, { level: 9 }));
let kept = 0;
for (let g = 0; g < frames; g++) if (!play[g]) kept++;
console.log(`${kept} of ${frames} frames off the play, in ${nRuns} runs: ${(raw.length / 1024).toFixed(0)} KB raw → ${out}`);
