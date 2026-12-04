/**
 * The decoded stages (level.ts) against the game, tile by tile, on every frame of a run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   FROM= / TO=: the frames; DMA=q …: a timed run (timing-try.ts) instead of FCEUX's;
 *   POKE=<stage>: enter that stage by `$00B2` on frame 30 (level-poke.ts); EXAMPLES=n: mismatches shown.
 *
 * On each frame with the background on, every line whose plane row starts a tile (plane y % 8 = 2)
 * is looked up in the nametable the PPU drew it from (machine.ts lineX/lineY, the nametables taken
 * at line 120) at two points of each tile (x + 2 and x + 5) and compared with the decoded field at
 * the camera (`$85:$84`, `$87` × 240 + `$86`) + the screen place; the line's world place is the
 * camera moved by however far its scroll is from it (`near`, within ±128 across and ±120 down: the
 * game keeps the nametable's halves with its own toggles, `$64` bits 0-1, so a screen of the world
 * can sit in either half).
 * A mismatch is tagged with the instruction that wrote the nametable byte.
 */
import { Run } from './run.ts';
import { STAGES, decode, type Field } from './level.ts';
import { timedRun } from './experiments/timing-try.ts';

const step = Number(process.argv[2] || 1);
const FROM = Number(process.env.FROM ?? 1);
const run = process.env.DMA
  ? timedRun(process.env.DMA, Number(process.env.NMI ?? 0), Number(process.env.LEAD ?? 0))
  : new Run();
const m = run.m;
if (process.env.POKE) {
  run.to(30);
  m.ram[0xb2] = Number(process.env.POKE);
}
run.to(FROM - 1);
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; v: number; ctrl: number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
m.hooks.exec = (pc) => (curPc = pc);
// Every nametable write goes through the VRAM buffer at `$0500` (`$E102-$E124` copies it in the
// NMI): the byte's own writer, the routine that filled the buffer, is the one that counts.
const bufWriter = new Int32Array(0x100).fill(-1);
let lastBuf = -1;
m.hooks.read = (a) => {
  if (a >= 0x500 && a < 0x600) lastBuf = a - 0x500;
};
m.hooks.write = (a) => {
  if (a >= 0x500 && a < 0x600) bufWriter[a - 0x500] = curPc;
  if (a !== 0x2007) return;
  const at = ppu.v & 0x3fff;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = curPc === 0xe11e && lastBuf >= 0 ? bufWriter[lastBuf] : curPc;
};
const scanline = ppu.scanline.bind(ppu);
let chr120 = -1;
ppu.scanline = (line) => {
  scanline(line);
  if (line === 120) chr120 = (m as unknown as { nes: { mapper: { chrAt(a: number): number } } }).nes.mapper.chrAt(ppu.ctrl & 0x10 ? 0x1000 : 0);
  if (line === 120)
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
};

function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const tile = nt[n * 0x400 + row * 32 + col];
  const attr = nt[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  const palette = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile, palette, by: ntWriter[n * 0x400 + row * 32 + col] };
}

const fields = new Map<number, Field>(STAGES.map((s) => [s.n, decode(s)]));
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; by: Map<string, number>; examples: string[] };
const stats = new Map<number, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
const EXAMPLES = Number(process.env.EXAMPLES ?? 5);
for (let f = FROM; f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  const r = m.ram;
  const field = fields.get(r[0xb2]);
  if (!field || !(m.lineMask[120] & 0x08)) continue;
  // Bank $18000 at $8000 is the cards' and the title's (the stage card is drawn from it by $C990).
  if ((m as unknown as { prgOffset(a: number): number }).prgOffset(0x8000) === 0x18000) continue;
  let camX = r[0x85] * 256 + r[0x84];
  // Stage 3's boss room: `$B7D3-$B7F2` draws the layout's screens 25 and 26 (each into the nametable
  // of its index's parity, `$C869`: 26 into $2000, 25 into $2400) and puts `$85` back on 23; the
  // scroll is the room's own (`$B7C9` clears `$66`/`$67`), so the view stands on screen 26 with 25
  // left of it. The background bank is $3000 for as long as the room lasts.
  const room = field.stage.n === 3 && chr120 === 0x3000;
  if (room) camX = 26 * 256;
  const camY = r[0x87] * 240 + r[0x86];
  let s = stats.get(field.stage.n);
  if (!s) stats.set(field.stage.n, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, by: new Map(), examples: [] }));
  s.frames++;
  let bad = 0;
  for (let sy = 0; sy < 240; sy++) {
    if (m.lineY[sy] % 8 !== 2) continue;
    const wy = camY + near(m.lineY[sy] - (camY + sy), 240) + sy;
    for (let sx = 0; sx < 256; sx += 8)
      for (const dx of [2, 5]) {
        const wx = camX + near(m.lineX[sy] - camX, 256) + sx + dx;
        const tx = wx >> 3;
        const ty = Math.floor(wy / 8);
        if (tx < 0 || ty < 0 || tx >= field.width || ty >= field.height) continue;
        s.tiles++;
        const shown = shownAt(sx + dx, sy);
        const i = ty * field.width + tx;
        if (shown.tile === field.tiles[i] && shown.palette === field.pals[i]) continue;
        bad++;
        const k = `${shown.tile !== field.tiles[i] ? 'tile' : 'palette'} by $${hx(shown.by)}${shown.by === 0xe7f1 ? ' (a patch, $E7A0 from the table at $801A)' : ''}`;
        s.by.set(k, (s.by.get(k) ?? 0) + 1);
        if (s.examples.length < EXAMPLES)
          s.examples.push(
            `frame ${f} screen ${sx + dx},${sy} world ${wx},${wy}: shown ${hx(shown.tile)}/${shown.palette} decoded ${hx(field.tiles[i])}/${field.pals[i]} (block ${hx(field.blocks[i])}) ${k}`,
          );
      }
  }
  s.bad += bad;
  if (bad) s.badFrames++;
  if (bad && process.env.FRAMES) console.log(`frame ${f} stage ${field.stage.n} bad ${bad} camera ${camX},${camY} lineX0 ${m.lineX[0]} lineY0 ${m.lineY[0]}`);
}
for (const [n, s] of stats) {
  console.log(`stage ${n}: ${s.frames} frames, ${s.tiles} tile points, ${s.bad} differ on ${s.badFrames} frames`);
  for (const [k, c] of [...s.by].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${c} ${k}`);
  for (const e of s.examples) console.log(`  ${e}`);
}
