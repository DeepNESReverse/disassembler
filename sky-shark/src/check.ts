/**
 * The decoded map against the game, on every frame of a stage's visit (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts <stage 1-5> [--drain] [--from F] [--to T] [--colors 3] [--k 17] [--examples 8]
 *
 * The run is visit.ts' (`intoStage`: the plane immortal, `--drain` to get past stage 5's bomber), played
 * from power-on to the stage's end (`$0061` moves on; stage 5 without `--drain`: 600 frames into the
 * bomber's stop). On each frame whose field is on (PPUMASK bit 3 on line 100):
 *
 * - **The camera of the frame**: `$0028:$0027` as the NMI writes the field's scroll (`$DA0B`, `STA $2005`
 *   with `$25`; `$DC91` from the landing on), before its camera step (`$DA19`): the camera the field is drawn at (as line 100 is
 *   drawn the step has moved it one on, every second frame). On the unwrapped axis (level.ts
 *   `cameraLine`: after the wrap `$8000` → `$D0DF`, stage 5's end). K = CAMERA_TO_FIELD (17,
 *   experiments/field-line.ts).
 * - **Tiles**: each field line L (0-193) where a tile row starts in the plane (the line's nametable y,
 *   machine.ts `lineY`, ≡ 0 mod 8) and runs 8 lines on, every one of the 32 tiles is looked up in the
 *   nametable the PPU drew it from (y 0-239 nametable `$2000`, 240-479 `$2800`; horizontal mirroring)
 *   at two points near its corners, (8tx, L) and (8tx + 7, L + 7), each against the decoded map at
 *   line camera + K + its field line, x the same (no horizontal scroll): the tile number and the
 *   palette group the attribute byte gives there. A mismatch is tagged with who wrote the nametable byte
 *   (the instruction, and the camera then) — the snapshot of the nametables is taken at line 100.
 * - **Colours** (every `--colors`-th frame): every field pixel as the PPU drew it — the snapshot's tile,
 *   the CHR the machine had at PPU `$1000 + …` on that line, the PPU's palette at line 100 — against the
 *   picture's pixel (render.ts `colorAt`), as NES colour indices. A mismatch whose tile matched is put
 *   down to the palette (the PPU's colour for that index differs from the row's decoded palette) or the
 *   CHR bank (the line's bank is not the row's section's `$12`).
 */
import { intoStage } from './visit.ts';
import { decodeMap, cameraLine, tileAt, CAMERA_TO_FIELD, FIELD_LINES, chr, paletteColors } from './level.ts';
import { colorAt } from './render.ts';
import { opt, positional } from '../libs/kit/src/experiments/args.ts';

const n = Number(positional()[0]);
if (!(n >= 1 && n <= 5)) throw new Error('usage: check.ts <stage 1-5> [--drain]');
const drain = process.argv.includes('--drain');
const FROM = Number(opt('from') ?? 200);
const TO = Number(opt('to') ?? 16000);
const COLORS = Number(opt('colors') ?? 3);
const K = Number(opt('k') ?? CAMERA_TO_FIELD);
const EXAMPLES = Number(opt('examples') ?? 8);
const map = decodeMap();
const run = intoStage(n, { drain });
const m = run.m;
const ppu = m.ppu as unknown as {
  scanline(l: number): void; vram: Uint8Array; bank(n: number): number; v: number; palette: Uint8Array; chrLines: number[][];
};
const hx = (v: number, w = 2) => (v < 0 ? '-' : v.toString(16).toUpperCase().padStart(w, '0'));

// Who wrote each nametable byte: the instruction and the camera then.
const writer = new Int32Array(0x1000).fill(-1);
const writerCam = new Int32Array(0x1000).fill(-1);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  // The field's scroll is written here (`$DA06-$DA13`: x 0, y `$25`, the nametable bit `$26`), before
  // the NMI's camera step (`$DA19`): the camera the frame's field is drawn at. From the landing on (the
  // player state `$067E,X` ≥ 0, `$D9EF`) the NMI writes it at `$DC8A-$DC99` instead.
  if (p === 0xda0b || p === 0xdc91) camScroll = (m.ram[0x28] << 8) | m.ram[0x27];
  exec?.(p);
};
m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const at = ppu.v & 0x3fff;
  if (at < 0x2000 || at >= 0x3000) return;
  const i = ppu.bank((at >> 10) & 3) + (at & 0x3ff);
  writer[i] = pc;
  writerCam[i] = (m.ram[0x28] << 8) | m.ram[0x27];
};
// The nametables, their writers, the palette and the camera as line 100 is drawn.
const nt = new Uint8Array(0x1000);
const ntBy = new Int32Array(0x1000);
const ntCam = new Int32Array(0x1000);
const pal = new Uint8Array(32);
let cam100 = 0;
let camScroll = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line !== 100) return;
  for (let k = 0; k < 4; k++) {
    const b = ppu.bank(k);
    nt.set(ppu.vram.subarray(b, b + 0x400), k * 0x400);
    ntBy.set(writer.subarray(b, b + 0x400), k * 0x400);
    ntCam.set(writerCam.subarray(b, b + 0x400), k * 0x400);
  }
  pal.set(ppu.palette);
  cam100 = camScroll;
};

/** The background as the PPU drew it at field line `line`, x: tile, group, where it came from. */
function shownAt(x: number, line: number) {
  const py = m.lineY[line] % 480;
  const k = py >= 240 ? 2 : 0;
  const col = x >> 3;
  const row = (py % 240) >> 3;
  const i = k * 0x400 + row * 32 + col;
  const a = k * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2);
  const group = (nt[a] >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile: nt[i], group, by: ntBy[i], cam: ntCam[i], attrBy: ntBy[a], attrCam: ntCam[a], nt: k ? 0x2800 : 0x2000, row, py };
}

const stat = {
  frames: 0, tiles: 0, bad: 0, badFrames: 0, outside: 0,
  colorFrames: 0, pixels: 0, badPixels: 0, badPixelFrames: 0,
};
const kinds = new Map<string, number>();
const colorKinds = new Map<string, number>();
const examples: string[] = [];
const add = (mp: Map<string, number>, k: string, v = 1) => mp.set(k, (mp.get(k) ?? 0) + v);
const banks = new Map<string, number>();
/** Stretches of frames with mismatches: [first, last, tiles or pixels]. */
const badRuns: [number, number, number][] = [];
const colorRuns = new Map<string, [number, number, number][]>();
const addRun = (runs: [number, number, number][], f: number, k: number) => {
  const r = runs[runs.length - 1];
  if (r && f - r[1] <= 3) { r[1] = f; r[2] += k; } else runs.push([f, f, k]);
};
const fmtRuns = (runs: [number, number, number][]) =>
  runs.length > 16 ? `${runs.length} stretches, ${runs.slice(0, 12).map(([a, b, k]) => `${a}-${b} (${k})`).join(', ')} …` : runs.map(([a, b, k]) => `${a}-${b} (${k})`).join(', ');
const palettes = new Map<string, number>();
let wrapped = false;
let lastCam = -1;
let first = -1, last = -1;
let end = -1;
let stillFor = 0;
let prevY = -1;
for (let f = FROM; f <= TO; f++) {
  run.to(f);
  // The run's end: $0061 moved on (the next stage), or stage 5 standing 600 frames under the bomber.
  const y0 = m.lineY[0];
  stillFor = y0 === prevY ? stillFor + 1 : 0;
  prevY = y0;
  if (m.ram[0x61] !== n - 1) { end = f; break; }
  if (n === 5 && !drain && stillFor === 600 && f > 1000) { end = f; break; }
  if ((m.lineMask[100] & 0x08) === 0) continue;
  const cam = cam100;
  if (lastCam >= 0x8000 && lastCam < 0x8100 && cam >= 0xd000) wrapped = true; // $8000 → $D0DF
  const moved = lastCam >= 0 && cam !== lastCam;
  lastCam = cam;
  // From the stage's first scrolling frame (the loader's screens before it are not the field).
  if (first < 0 && !(moved && f > 300)) continue;
  if (first < 0) first = f;
  last = f;
  const base = cameraLine(cam, wrapped) + K;
  stat.frames++;
  let badHere = 0;
  for (let L = 0; L + 8 <= FIELD_LINES; L++) {
    if (m.lineY[L] % 8) continue;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineY[L + k] % 240 === (m.lineY[L] + k) % 240;
    if (!same) continue;
    for (let tx = 0; tx < 32; tx++) {
      const pts: [number, number][] = [[tx * 8, L], [tx * 8 + 7, L + 7]];
      const lines = pts.map(([x, l]) => ({ line: base + l, t: tileAt(map, base + l, x) }));
      if (lines.some((q) => !q.t)) { stat.outside++; continue; }
      stat.tiles++;
      let ok = true;
      let why = '';
      for (let p = 0; p < 2 && ok; p++) {
        const [x, l] = pts[p];
        const { line, t } = lines[p];
        const want = t!.tile;
        const group = t!.group;
        const a = shownAt(x, l);
        if (a.tile !== want) {
          ok = false;
          why = `tile by ${hx(a.by, 4)} at camera ${hx(a.cam, 4)}`;
          if (examples.length < EXAMPLES) examples.push(`f${f} camera ${hx(cam, 4)} field (${x},${l}) map line ${line} (row ${hx(t!.row.r, 3)}): PPU ${hx(a.nt, 4)} row ${a.row} tile ${hx(a.tile)} (by ${hx(a.by, 4)} at camera ${hx(a.cam, 4)}), map ${hx(want)}`);
        } else if (a.group !== group) {
          ok = false;
          why = `group by ${hx(a.attrBy, 4)} at camera ${hx(a.attrCam, 4)}`;
          if (examples.length < EXAMPLES) examples.push(`f${f} camera ${hx(cam, 4)} field (${x},${l}) map line ${line}: PPU group ${a.group} (by ${hx(a.attrBy, 4)} at camera ${hx(a.attrCam, 4)}), map ${group}`);
        }
      }
      if (ok) continue;
      stat.bad++;
      badHere++;
      const edge = L < 16 ? 'top rows' : L + 8 > FIELD_LINES - 16 ? 'bottom rows' : 'inside';
      add(kinds, `${edge}: ${why.replace(/ at camera .*/, '')}`);
    }
  }
  if (badHere) {
    stat.badFrames++;
    addRun(badRuns, f, badHere);
  }

  // What the field was drawn with (every frame): the background's CHR (line 100) and the palette.
  const half = (m.lineCtrl[100] >> 4) & 1;
  const slots = ppu.chrLines[100].slice(half * 4, half * 4 + 4);
  const row = tileAt(map, base + 100, 0)?.row;
  add(banks, `PPU ${half ? '$1000' : '$0000'} = CHR $${hx(slots[0], 5)} (4 KB bank ${hx(slots[0] >> 12)}) with $12 = ${hx(m.ram[0x12])}; line 100's row: section ${hx(row?.section ?? -1)} → bank ${hx(row?.chrBank ?? -1)}`);
  add(palettes, `$59 ${hx(m.ram[0x59])}: PPU ${[...pal.subarray(0, 16)].map((v) => hx(v)).join(' ')}`);

  if (f % COLORS) continue;
  stat.colorFrames++;
  let badPx = 0;
  for (let L = 0; L < FIELD_LINES; L++) {
    const line = base + L;
    const r = tileAt(map, line, 0)?.row;
    if (!r) continue;
    const rowPal = paletteColors(r.palette);
    const lineSlots = ppu.chrLines[L];
    const h = (m.lineCtrl[L] >> 4) & 1;
    for (let x = 0; x < 256; x++) {
      stat.pixels++;
      const a = shownAt(x, L);
      const fy = (m.lineY[L] % 240) & 7;
      const addr = a.tile * 16 + fy;
      const off = lineSlots[h * 4 + (addr >> 10)] + (addr & 0x3ff);
      const bit = 7 - (x & 7);
      const v = ((chr[off] >> bit) & 1) | (((chr[off + 8] >> bit) & 1) << 1);
      const got = v ? pal[a.group * 4 + v] : pal[0];
      const want = colorAt(map, line, x);
      if ((got & 0x3f) === (want & 0x3f)) continue;
      badPx++;
      const mt = tileAt(map, line, x)!;
      let why: string;
      if (a.tile !== mt.tile || a.group !== mt.group) why = 'the tile/group differs (counted above)';
      else if ((lineSlots[h * 4] >> 12) !== r.chrBank)
        why = `CHR bank ${hx(lineSlots[h * 4] >> 12)} on screen, the row's section ${hx(r.section)} has ${hx(r.chrBank)}`;
      else if (v ? pal[a.group * 4 + v] !== rowPal[a.group * 4 + v] : pal[0] !== rowPal[0]) {
        const own = paletteColors(m.ram[0x59] >> 1);
        // Colours 4, 8 and 12 are never drawn (colour 0 is `$3F00`'s), and `$3F14/18/1C` overwrite them.
        why = [...pal.subarray(0, 16)].every((c, i) => i % 4 === 0 && i > 0 ? true : c === own[i])
          ? `palette: screen $59 ${hx(m.ram[0x59])}, the row's ${hx(r.palette * 2)}`
          : `palette: the screen's is not $59 ${hx(m.ram[0x59])}'s (the buffer $0100 written by another)`;
      } else why = 'other';
      add(colorKinds, why);
      if (!colorRuns.has(why)) colorRuns.set(why, []);
      addRun(colorRuns.get(why)!, f, 1);
    }
  }
  if (badPx) stat.badPixelFrames++;
  stat.badPixels += badPx;
}
console.log(
  `stage ${n}${drain ? ' --drain' : ''}: frames ${first}-${last} (end ${end}), ${stat.frames} with the field on; ` +
    `${stat.tiles} tiles compared (${stat.outside} outside the map), ${stat.bad} differ on ${stat.badFrames} frames`,
);
for (const [k, c] of [...kinds].sort((a, b) => b[1] - a[1])) console.log(`   ${c} ${k}`);
if (badRuns.length) console.log(`   frames: ${fmtRuns(badRuns)}`);
for (const e of examples) console.log(`   e.g. ${e}`);
console.log(`colours: ${stat.colorFrames} frames (every ${COLORS}th), ${stat.pixels} pixels, ${stat.badPixels} differ on ${stat.badPixelFrames} frames`);
for (const [k, c] of [...colorKinds].sort((a, b) => b[1] - a[1])) console.log(`   ${c} ${k}; frames ${fmtRuns(colorRuns.get(k)!)}`);
console.log('the background CHR, frames:');
for (const [k, c] of [...banks].sort((a, b) => b[1] - a[1])) console.log(`   ${c} ${k}`);
console.log('the palettes, frames:');
for (const [k, c] of [...palettes].sort((a, b) => b[1] - a[1])) console.log(`   ${c} ${k}`);
