/**
 * The decoded maps against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [map id …]
 *   EXAMPLES=1: a few mismatches per map; DUMP=1: all of them
 *
 * The map is level `$03` + 1, entry `$1B`. The camera is the player's x less his screen x
 * (`$84:$77 - $15`), taken as the NMI writes the scroll; its low 9 bits must be the scroll line
 * 120 is drawn with (machine.ts lineX), else the frame counts as "camera off". For every line of
 * the frame whose nametable y starts a tile row of the map (rows 8-28) and whose 8 lines are drawn
 * with the same scroll, every tile wholly in view is compared with the decoded one, tile number
 * and palette, at two points near its corners. A mismatch is tagged with the instruction that
 * wrote the nametable byte last.
 */
import { Run } from './run.ts';
import { ROWS, SCREEN, TOP_ROW, hasEntry, mapData, ntX, tileAt, type MapData } from './level.ts';

const args = process.argv.slice(2);
const step = Number(args[0] || 1);
const wanted = args.length > 1 ? new Set(args.slice(1)) : null;

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let nmi = { x: 0, id: '' };
let cam = { x: 0, id: '' };
let scrolled = false;
const now = () => ({
  x: ((m.ram[0x84] << 8) | m.ram[0x77]) - m.ram[0x15],
  id: `l${m.ram[0x03] + 1}a${m.ram[0x1b]}`,
});
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === 0x2005 && !scrolled && m.nes.line >= 241) {
    scrolled = true;
    nmi = now();
  }
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = m.pc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) {
    cam = nmi;
    scrolled = false;
  }
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
  }
};

function shown(sx: number, sy: number) {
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

/** The lines that start a map tile row drawn whole with line 120's x scroll: [line, map row]. */
function rows(): [number, number][] {
  const out: [number, number][] = [];
  const fx = m.lineX[120];
  for (let l = 0; l + 7 < 240; l++) {
    const y = m.lineY[l] % 240;
    if (y & 7) continue;
    const r = (y >> 3) - TOP_ROW;
    if (r < 0 || r >= ROWS) continue;
    let ok = true;
    for (let k = 0; k < 8 && ok; k++) ok = m.lineX[l + k] === fx && m.lineY[l + k] % 240 === y + k && (m.lineMask[l + k] & 0x08) !== 0;
    if (ok) out.push([l, r]);
  }
  return out;
}

const maps = new Map<string, MapData>();
const mapOf = (id: string) => {
  if (!maps.has(id)) maps.set(id, mapData(Number(id[1]), Number(id[3])));
  return maps.get(id)!;
};

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; off: number; offFrames: number[]; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<string, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
for (let f = Number(process.env.FROM ?? 800); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  const id = cam.id;
  const level = Number(id[1]);
  if (level < 1 || level > 5 || !hasEntry(level, Number(id[3])) || (wanted && !wanted.has(id))) continue;
  const rs = rows();
  if (rs.length < 8) continue;
  const d = mapOf(id);
  let s = stats.get(id);
  if (!s) stats.set(id, (s = { frames: 0, off: 0, offFrames: [], tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  if (process.env.PROBE) {
    // Whole pages off, and the nametable x against the camera.
    const out: string[] = [];
    for (let dp = -3; dp <= 3; dp++) {
      const e = { ...d, base: d.base + dp * SCREEN };
      let bad = 0;
      let all = 0;
      for (const [line, ty] of rs) for (let tx = Math.ceil(cam.x / 8); tx * 8 - cam.x + 8 <= 256; tx++) {
        if (tx < 0 || tx >= d.width * 32) continue;
        all++;
        const want = tileAt(e, tx, ty);
        const a = shown(tx * 8 - cam.x, line);
        if (a.tile !== want.tile) bad++;
      }
      out.push(`${dp}:${bad}/${all}`);
    }
    console.log(`f${f} ${id} camera ${cam.x} nt ${ntX(d, cam.x)} line 120 x ${m.lineX[120]}: ${out.join(' ')}`);
    continue;
  }
  if (ntX(d, cam.x) !== m.lineX[120]) {
    s.off++;
    s.offFrames.push(f);
    continue;
  }
  let badHere = 0;
  for (const [line, ty] of rs) {
    for (let tx = Math.ceil(cam.x / 8); tx * 8 - cam.x + 8 <= 256; tx++) {
      if (tx < 0 || tx >= d.width * 32) continue;
      const sx = tx * 8 - cam.x;
      s.tiles++;
      const want = tileAt(d, tx, ty);
      const a = shown(sx, line);
      const b = shown(sx + 7, line + 7);
      if (a.tile === want.tile && a.palette === want.palette && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      const what = a.tile !== want.tile ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const k = `${tx},${ty}`;
      s.spots.set(k, (s.spots.get(k) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want.tile)}/${want.palette}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [id, s] of [...stats].sort()) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`${id}: ${s.frames} frames, ${s.off} with the camera off; ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  if (s.off) {
    const spans: string[] = [];
    for (const f of s.offFrames) {
      const last = spans.at(-1)?.split('-');
      if (last && Number(last.at(-1)) + step === f) spans[spans.length - 1] = `${last[0]}-${f}`;
      else spans.push(`${f}`);
    }
    console.log(`   camera off on ${spans.join(' ')}`);
  }
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
