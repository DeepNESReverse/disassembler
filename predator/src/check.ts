/**
 * The decoded stages against the game, tile by tile, on every frame of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per stage; DUMP=1: all; FROM= / TO=: the frames; STAGE=<hex>: one.
 *
 * In play on a stage (`$0511` = 2: 5 on the stage's card; `$000D` < `$80`; the background on), each field line (nametable rows 4-29) whose
 * row starts a tile is looked up in the nametable the PPU drew it from (machine.ts lineX/lineY) at
 * two points near a tile's corners and compared with the decoded map (level.ts) at the camera
 * (`$16:$15`) + the screen place, in the section `$17`; the line's world x is the camera moved by however far its scroll
 * is from it (`near`, within ±256). A mismatch is tagged with the instruction that wrote the
 * nametable byte (the NMI's copies from the column buffer `$53-$84` traced back to the instruction
 * that filled the buffer byte).
 */
import { Run } from './run.ts';
import { decodeMap, walk, ROWS, type MapData } from './level.ts';

const step = Number(process.argv[2] || 1);
const FROM = Number(process.env.FROM ?? 1);
const run = new Run();
const m = run.m;
run.to(FROM - 1);
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; v: number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
m.hooks.exec = (pc) => (curPc = pc);
const ramWriter = new Int32Array(0x800).fill(-1);
let lastRead = -1;
m.hooks.read = (a) => {
  if (a < 0x800) lastRead = a;
};
// The NMI's unrolled copies to $2007 (`$EF00`-`$F0D8`, `$F1A0`-`$F240`) write what the main loop
// put in RAM; the byte's own writer is the one that counts.
const isCopy = (pc: number) => (pc >= 0xef00 && pc < 0xf0e0) || (pc >= 0xf1a0 && pc < 0xf240);
m.hooks.write = (a) => {
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = ppu.v & 0x3fff;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = isCopy(curPc) && lastRead >= 0 ? ramWriter[lastRead] : curPc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 120) {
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
  return { tile, palette, row, by: ntWriter[n * 0x400 + row * 32 + col], attrBy: ntWriter[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)] };
}

const { stages } = walk();
const maps = new Map<string, MapData>(stages.flatMap((s) => s.sections.map((_, k) => [`${s.number}.${k}`, decodeMap(s, k)] as [string, MapData])));
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<number, Stat>(); // by stage × 16 + section;
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
const offsets = new Map<number, number>();
for (let f = FROM; f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  const st = m.ram[0x0d];
  const map = maps.get(`${st}.${m.ram[0x17]}`);
  if (m.ram[0x511] !== 2) continue;
  if (!map || (process.env.STAGE && st !== parseInt(process.env.STAGE, 16))) continue;
  if ((m.lineMask[120] & 0x08) === 0) continue;
  let s = stats.get(st * 16 + m.ram[0x17]);
  if (!s) stats.set(st * 16 + m.ram[0x17], (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const camX = m.ram[0x15] | (m.ram[0x16] << 8);
  const d = ((m.lineX[120] - camX) % 512 + 512) % 512;
  offsets.set(d, (offsets.get(d) ?? 0) + 1);
  let badHere = 0;
  for (let line = 0; line + 8 <= 240; line++) {
    const row = (m.lineY[line] % 240) >> 3;
    if (m.lineY[line] % 8 || row < 4 || row >= 4 + ROWS) continue;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] % 240 === (m.lineY[line] + k) % 240;
    if (!same) continue;
    const wx = camX + near(m.lineX[line] - camX, 512);
    const ty = row - 4;
    for (let tx = Math.ceil(wx / 8); tx * 8 - wx + 8 <= 256; tx++) {
      const sx = tx * 8 - wx;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
      if (tx < 0 || tx >= map.w) continue;
      const want = map.tiles[ty * map.w + tx];
      const group = map.pal[(ty >> 1) * (map.w / 2) + (tx >> 1)];
      s.tiles++;
      const a = shownAt(sx, line);
      const b = shownAt(sx + 7, line + 7);
      if (a.tile === want && a.palette === group && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      const what = a.tile !== want ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const k2 = `${tx},${ty}`;
      s.spots.set(k2, (s.spots.get(k2) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want)}/${group} by ${hx(a.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
console.log(`line 120's scroll minus the camera: ${[...offsets].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, n]) => `${k}×${n}`).join(' ')}`);
for (const [id, s] of [...stats].sort((p, q) => p[0] - q[0])) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`stage ${hx(id >> 4)} section ${id & 15}: ${s.frames} frames; ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
