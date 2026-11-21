// §48: every pose of a character as the game draws it, for redrawing elsewhere (the user: the T-800 on the bike of
// level 2 and the bar's boss, to ChatGPT). Slot 0's frames as the TAS shows them over `from`-`to` (each distinct
// frame $04A7/8 once), or a list of frames forced into slot 0 (FORCE=8d-a1; BASE=40 in the bar: the boss's banks
// R3-R5, else the game's base): its sprites only — the pixels of the PPU's sprite layer under the OAM entries slot 0 laid (the lay
// routines' STA $0201,X) the frame before — cropped to them, the rest magenta. → runs/poses/<name>/<frame>.png (1x) and layout.json (each frame's sprites against
// the picture's top-left: x, y, tile, attribute),
// then tools/pose-sheet.py makes the sheet.
//   node --experimental-strip-types --no-warnings src/experiments/pose-sheets.ts bike 9010 12400
//   FORCE=8d-a1 BASE=40 AWAY=40 node --experimental-strip-types --no-warnings src/experiments/pose-sheets.ts boss 8600
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { TRANSPARENT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [name, a, b] = [process.argv[2] ?? 'bike', Number(process.argv[3] ?? 9010), Number(process.argv[4] ?? 12400)];
// (FORCE: a range "8d-a1" or a list "1b,2,3,e0")
const force = process.env.FORCE ? process.env.FORCE.split(',').flatMap((part) => { const [lo, hi] = part.split('-').map((v) => parseInt(v, 16)); return Array.from({ length: (hi ?? lo) - lo + 1 }, (_, i) => lo + i); }) : null;
const SITES = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((s) => s + 9));
const run = new Run(), m = run.m, r = m.ram;
let slot = -1, want = -1;
let laid: number[] = [];
m.hooks.exec = (pc) => {
  if (m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
  if (pc === 0x80c6) {
    slot = m.cpu.x;
    if (slot === 0) laid = [];
    if (slot === 0 && want >= 0) { const p = 0x8807 + 4 * want; r[0x89] = p & 255; r[0x8a] = p >> 8; }
  }
  if (pc === 0x80ef && slot === 0 && want >= 0 && process.env.BASE) r[0x8c] = parseInt(process.env.BASE, 16);
  if (SITES.has(pc) && slot === 0) laid.push(m.cpu.x);
};
const dir = `runs/poses/${name}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const done = new Set<number>();
const layout: Record<string, { x: number; y: number; tile: number; attr: number }[]> = {};
const shoot = (frame: number, oam: { x: number; y: number; tile?: number; attr?: number }[]) => {
  if (!oam.length) return;
  const x0 = Math.min(...oam.map((o) => o.x)), x1 = Math.max(...oam.map((o) => o.x)) + 8;
  const y0 = Math.min(...oam.map((o) => o.y)) + 1, y1 = Math.max(...oam.map((o) => o.y)) + 9;
  const W = x1 - x0, H = y1 - y0, px = new Uint32Array(W * H).fill(0xff00ff);
  const sp = m.ppu.sprites;
  for (const o of oam) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const X = o.x + x, Y = o.y + 1 + y;
    if (X < 0 || X >= 256 || Y < 0 || Y >= 240) continue;
    const v = sp[Y * WIDTH + X];
    if (v !== TRANSPARENT) px[(Y - y0) * W + (X - x0)] = v;
  }
  writeFileSync(`${dir}/${frame.toString(16).padStart(3, '0')}.png`, encodePng(px, W, H, 1));
  // (the frame's sprites as laid, against its picture's top-left: for redrawn art put back the game's way)
  layout[frame.toString(16)] = oam.map((o) => ({ x: o.x - x0, y: o.y + 1 - y0, tile: o.tile ?? -1, attr: o.attr ?? -1 }));
  done.add(frame);
};
if (force) {
  run.to(a);
  for (const f of [...force, force[force.length - 1]]) {
    // (slot 0 laid with frame f this frame; its picture on the next)
    const prev = want; want = f;
    // (AWAY=n: slot 0 put n px into the screen from its left edge — away from the others, the real boss)
    if (process.env.AWAY) { const cx = (r[0xc4] | (r[0xc5] << 8)) + 16 + Number(process.env.AWAY); r[0x427] = cx & 255; r[0x428] = cx >> 8; }
    run.to(run.frame + 1);
    if (prev >= 0) shoot(prev, laidBefore);
    laidBefore = laid.map((o) => ({ x: r[0x203 + o], y: r[0x200 + o], tile: r[0x201 + o], attr: r[0x202 + o] })).filter((o) => o.y < 0xef);
  }
} else {
  run.to(a - 1);
  let pending: { frame: number; oam: { x: number; y: number }[] } | null = null;
  for (let f = a; f <= b; f++) {
    run.to(f);
    if (pending && !done.has(pending.frame)) shoot(pending.frame, pending.oam);
    const fr = r[0x4a7] | (r[0x4a8] << 8);
    pending = { frame: fr, oam: laid.map((o) => ({ x: r[0x203 + o], y: r[0x200 + o] })).filter((o) => o.y < 0xef) };
  }
}
var laidBefore: { x: number; y: number; tile: number; attr: number }[];
writeFileSync(`${dir}/layout.json`, JSON.stringify(layout));
console.log(`${dir}: ${[...done].sort((p, q) => p - q).map((f) => f.toString(16)).join(' ')}`);
