/**
 * The decoded levels against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [level …]
 *   EXAMPLES=1: a few mismatches per level; DUMP=1: all of them; FROM= / TO=: the frames.
 *
 * For each frame in play (level.ts inPlay, the background on), every tile of the field (lines 51-239)
 * is looked up in the nametable the PPU drew it from (machine.ts lineX/lineY per line) at two
 * points near its corners and compared with the decoded level's at the line's world place
 * (camera.ts: the room row by the best agreement during a vertical move): tile number and palette. A mismatch is tagged with the instruction that last wrote
 * the nametable byte.
 */
import { Run } from './run.ts';
import { inPlay, level, mapTile, LEVEL_NAMES, type Level } from './level.ts';
import { FIELD_TOP, fieldRows, lineAt } from './camera.ts';

const args = process.argv.slice(2);
const step = Number(args[0] || 1);
const wanted = args.length > 1 ? new Set(args.slice(1).map(Number)) : null;

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  curPc = pc;
  exec?.(pc);
};
// The NMI copies buffers to the PPU (`$C699-$C6C1`, the buffer `$056E`): such a write is tagged with the
// instruction that filled the buffer's byte (the last write to the RAM byte it read).
const ramWriter = new Int32Array(0x800).fill(-1);
let lastRead = -1;
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a < 0x800) lastRead = a;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = curPc >= 0xc651 && curPc < 0xc780 && lastRead >= 0 ? ramWriter[lastRead] : curPc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
  }
};

export function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const tile = nt[n * 0x400 + row * 32 + col];
  const attr = nt[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  const palette = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile, palette, by: ntWriter[n * 0x400 + row * 32 + col], attrBy: ntWriter[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)] };
}

const levels = new Map<number, Level>();
const levelOf = (l: number) => {
  if (!levels.has(l)) levels.set(l, level(l));
  return levels.get(l)!;
};

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; skipped: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<string, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
for (let f = Number(process.env.FROM ?? 100); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  if (!inPlay(m.ram)) continue;
  const l = m.ram[0xc8];
  if (wanted && !wanted.has(l)) continue;
  const name = LEVEL_NAMES[l];
  const lv = levelOf(l);
  let s = stats.get(name);
  if (!s) stats.set(name, (s = { frames: 0, skipped: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  if ((m.lineMask[120] & 0x08) === 0) {
    s.skipped++;
    continue;
  }
  s.frames++;
  let badHere = 0;
  const rows = fieldRows(m, lv);
  for (let line = FIELD_TOP; line + 8 <= 240; line++) {
    const w = lineAt(m, line, rows[line]);
    if (w.y % 8) continue; // a tile row starts on this line
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] % 240 === (m.lineY[line] + k) % 240;
    if (!same) continue;
    const ty = w.y / 8;
    for (let tx = Math.ceil(w.x / 8); tx * 8 - w.x + 8 <= 256; tx++) {
      const sx = tx * 8 - w.x;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue; // the left column hidden
      const want = mapTile(lv, tx, ty);
      if (!want) continue;
      s.tiles++;
      const a = shownAt(sx, line);
      const b = shownAt(sx + 7, line + 7);
      if (a.tile === want.tile && a.palette === want.palette && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      const what = a.tile !== want.tile ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const key = `${tx},${ty}`;
      s.spots.set(key, (s.spots.get(key) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want.tile)}/${want.palette} block ${hx(want.block)} macro ${hx(want.macro)} by ${hx(a.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [id, s] of stats) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`${id}: ${s.frames} frames (${s.skipped} skipped); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
