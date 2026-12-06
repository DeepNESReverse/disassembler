/**
 * The decoded maps (level.ts) against the game, on every frame a scene's field is up (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/check.ts <scene 1-14> [--max 9000] [--enter x hex] [--examples 6] [--json]
 *
 * The run is visit.ts' `intoLevel(n)` (immortal, the end's "all killed" test skipped, the walk with its
 * per-level help: VISITS in visit.ts), played from power-on until the scene ends (`$0501` moves on) or
 * --max frames. A frame is checked when `$0501` = n and PPUMASK shows the background on line 100.
 *
 * - **The camera of the frame**: `$03E2` × 256 + `$03FC` in RAM as line 100 is drawn (the last value that held
 *   2 frames: the page and the fine byte are written apart, one frame showing page + 1 with the old fine
 *   byte), put on the x
 *   scroll the PPU drew line 100 with (machine `lineX`, 0-511 in the two side-by-side nametables): the
 *   two agree mod 512 but on the frames the page `$03E2` and the fine byte are written apart (STATUS
 *   §3), where the camera is moved by the difference (counted).
 * - **Tiles**: every nametable row r (0 … min(H, 30) - 1) drawn whole on the screen (lines 24 + 8r …
 *   24 + 8r + 7, all with y scroll 216 + line), every tile in it at two points near its corners, (x0+1,
 *   y0+1) and (x0+6, y0+6), each looked up in the nametables as the PPU had them at line 100 (vertical
 *   mirroring: plane x 0-255 `$2000`, 256-511 `$2400`) and in the map at (camera + screen x, 8r + …):
 *   the tile number and the attribute group. A mismatch is tagged with the instruction that wrote the
 *   nametable byte and the camera then.
 * - **Coverage**: the map columns that were checked (seen on any frame) out of the map's width.
 */
import { intoLevel, camera } from './visit.ts';
import { sceneMap, tileAt, groupAt, FIELD_TOP } from './level.ts';
import { flag, opt, positional } from '../libs/kit/src/experiments/args.ts';

const n = Number(positional()[0]);
if (!(n >= 1 && n <= 14)) throw new Error('usage: check.ts <scene 1-14>');
const MAX = Number(opt('max') ?? 9000);
const EXAMPLES = Number(opt('examples') ?? 6);
const map = sceneMap(n);
// --enter x: into the door at screen x near the field's start (level 1's first shed: 18).
const enter = opt('enter') !== undefined ? parseInt(opt('enter')!, 16) : undefined;
const run = intoLevel(n, { enter });
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(k: number): number; v: number };
const hx = (v: number, w = 2) => (v < 0 ? '-' : v.toString(16).toUpperCase().padStart(w, '0'));

const writer = new Int32Array(0x1000).fill(-1);
const writerCam = new Int32Array(0x1000).fill(-1);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => { pc = p; exec?.(p); };
// The NMI's `$9DDE` copies the VRAM queue `$0300-$037F` to `$2007` (`$9E13`): a byte written from the
// queue is put down to the instruction that filled its slot.
const qBy = new Int32Array(0x80).fill(-1);
m.hooks.write = (a) => {
  if (a >= 0x300 && a < 0x380) qBy[a - 0x300] = pc;
  if (a !== 0x2007) return;
  const at = ppu.v & 0x3fff;
  if (at < 0x2000 || at >= 0x3000) return;
  const i = ppu.bank((at >> 10) & 3) + (at & 0x3ff);
  writer[i] = pc === 0x9e13 ? qBy[(m.nes.cpu.y - 1) & 0x7f] : pc;
  writerCam[i] = camera(m.ram);
};
const nt = new Uint8Array(0x800);
const ntBy = new Int32Array(0x800);
const ntCam = new Int32Array(0x800);
let cam100 = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line !== 100) return;
  for (let k = 0; k < 2; k++) {
    const b = ppu.bank(k);
    nt.set(ppu.vram.subarray(b, b + 0x400), k * 0x400);
    ntBy.set(writer.subarray(b, b + 0x400), k * 0x400);
    ntCam.set(writerCam.subarray(b, b + 0x400), k * 0x400);
  }
  // The page `$03E2` and the fine byte are written apart (one frame shows page + 1 with the old fine
  // byte, STATUS §3): a RAM camera is taken once it has held 2 frames.
  const c = camera(m.ram);
  if (c === camLast) cam100 = c;
  camLast = c;
};
let camLast = -1;

/** The PPU's tile and group at plane x px (0-511), nametable line py (0-239). */
function shown(px: number, py: number) {
  const k = (px >> 8) & 1;
  const col = (px >> 3) & 31;
  const row = py >> 3;
  const i = k * 0x400 + row * 32 + col;
  const a = k * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2);
  const group = (nt[a] >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile: nt[i], group, by: ntBy[i], cam: ntCam[i], attrBy: ntBy[a], attrCam: ntCam[a] };
}

const stat = { frames: 0, tiles: 0, bad: 0, badFrames: 0, moved: 0, outside: 0 };
const kinds = new Map<string, number>();
const examples: string[] = [];
const runs: [number, number, number][] = [];
const seen = new Uint8Array(map.w);
const rows = Math.min(map.h, 30);
// A map whose `$A4B9` is 0 (level 4) is loaded whole into the two nametables and never streamed: the
// camera wraps on it (map x = camera mod its width).
const wrap = map.a4b9 === 0;
const W = map.w * 8;
const mx = (x: number) => (wrap ? ((x % W) + W) % W : x);
let firstF = -1, lastF = -1, end = -1, minCam = 1e9, maxCam = -1;
let fieldOn = false;
let prevCam = -1;
for (let f = 470; f <= MAX; f++) {
  run.to(f);
  const s = m.ram[0x501];
  if (s === n) fieldOn = true;
  else if (fieldOn) { end = f; break; }
  if (s !== n || (m.lineMask[100] & 0x08) === 0) continue;
  // The frame's camera: RAM's, moved onto line 100's x scroll (mod 512).
  // Continuity first: the last checked camera moved onto line 100's x scroll, when that is a small step
  // (the walk scrolls ≤ 8 px a frame); else (a door's jump) the RAM camera moved onto it.
  const sd = (from: number) => { const d = (((m.lineX[100] - from) % 512) + 512) % 512; return d > 256 ? d - 512 : d; };
  let cam = prevCam >= 0 && Math.abs(sd(prevCam)) <= 32 ? prevCam + sd(prevCam) : cam100 + sd(cam100);
  if (cam !== cam100) stat.moved++;
  prevCam = cam;
  if (firstF < 0) firstF = f;
  lastF = f;
  minCam = Math.min(minCam, cam); maxCam = Math.max(maxCam, cam);
  stat.frames++;
  let badHere = 0;
  for (let r = 0; r < rows; r++) {
    const L = FIELD_TOP + 8 * r;
    if (L + 7 > 239) break;
    let same = true;
    for (let k = 0; k < 8 && same; k++) same = m.lineY[L + k] % 240 === (216 + L + k) % 240 && m.lineX[L + k] === m.lineX[100];
    if (!same) continue;
    const fine = m.lineX[L] & 7;
    for (let j = 0; j <= 32; j++) {
      const x0 = 8 * j - fine;
      const pts = [[x0 + 1, 8 * r + 1], [x0 + 6, 8 * r + 6]].filter(([x]) => x >= 0 && x < 256);
      if (!pts.length) continue;
      const mc = mx(cam + pts[0][0]) >> 3;
      if (mc < 0 || mc >= map.w) { stat.outside++; continue; }
      stat.tiles++;
      seen[mc] = 1;
      let why = '';
      for (const [x, y] of pts) {
        const want = tileAt(map, mx(cam + x) >> 3, y >> 3);
        const a = shown((m.lineX[L] + x) & 511, y);
        if (a.tile !== want) why ||= `tile by ${hx(a.by, 4)}`;
        else if (a.group !== groupAt(map, mx(cam + x) >> 3, y >> 3)) why ||= `group by ${hx(a.attrBy, 4)}`;
        if (why && examples.length < EXAMPLES && !badHere)
          examples.push(`f${f} camera ${cam} screen (${x},${L + (y & 7)}) map (${cam + x},${y}): PPU tile ${hx(a.tile)} group ${a.group} (by ${hx(a.by, 4)} at camera ${a.cam}), map tile ${hx(want)} group ${groupAt(map, (cam + x) >> 3, y >> 3)}`);
        if (why) break;
      }
      if (!why) continue;
      stat.bad++;
      badHere++;
      kinds.set(why, (kinds.get(why) ?? 0) + 1);
    }
  }
  if (badHere) {
    stat.badFrames++;
    const q = runs[runs.length - 1];
    if (q && f - q[1] <= 3) { q[1] = f; q[2] += badHere; } else runs.push([f, f, badHere]);
  }
}
const cov = seen.reduce((a, b) => a + b, 0);
const spans: string[] = [];
for (let c = 0; c < map.w; c++) if (seen[c] && !seen[c - 1]) { let e = c; while (seen[e + 1]) e++; spans.push(`${c * 8}-${e * 8 + 7}`); }
const fmtRuns = runs.length > 12 ? `${runs.length} stretches: ${runs.slice(0, 10).map(([a, b, k]) => `${a}-${b} (${k})`).join(', ')} …` : runs.map(([a, b, k]) => `${a}-${b} (${k})`).join(', ');
console.log(`scene ${n} (${map.w * 8}×${map.h * 8}): frames ${firstF}-${lastF}${end > 0 ? `, scene ends ${end}` : `, stopped at --max ${MAX}`}; checked ${stat.frames} frames, ${stat.tiles} tiles, ${stat.bad} mismatched on ${stat.badFrames} frames; camera ${minCam}-${maxCam} (${stat.moved} frames moved onto the PPU's scroll)`);
console.log(`  coverage: ${cov} of ${map.w} map columns (${((100 * cov) / map.w).toFixed(1)} %): x ${spans.join(', ')}`);
if (stat.bad) {
  console.log(`  mismatches by writer: ${[...kinds].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join('; ')}`);
  console.log(`  frames: ${fmtRuns}`);
  for (const e of examples) console.log(`  e.g. ${e}`);
}
if (flag('json')) console.log(JSON.stringify({ n, ...stat, coverage: cov / map.w, spans, kinds: Object.fromEntries(kinds), runs }));
