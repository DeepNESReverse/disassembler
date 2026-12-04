// The sewer (area 2), which the TAS never enters (STATUS §9), played here and checked against its
// decoded map (out/levels/a2.json). From the run's street (movie frame 560) the hero walks right: a
// car kills him (area 20, the lost life), he starts the street again, and the man at its start drags
// him into the sewer (the script at $8C15, `45 02 19 47`). There, with `$02C0` (his health) held
// at 113, he goes on to the right, jumping, punching, waiting — the pads `PLAN` gives, a step per
// frame range — until the game leaves area 2. Every frame with the picture on, the field's
// nametable tiles (two points a tile, as check.ts) against the map at the camera: the count of
// mismatches, the camera's range, where the game goes next, and shots on the way.
//   node --experimental-strip-types --no-warnings src/experiments/sewer-check.ts [shots dir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { blockAt, loadArea, tileOf } from '../level.ts';
import { BUTTON } from '../machine.ts';
import { Run } from '../run.ts';

const shots = process.argv[2];
const BOUND = Number(process.env.BOUND ?? 0x7f);
if (shots) mkdirSync(shots, { recursive: true });
const run = new Run();
run.to(560);
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number; mask: number };
const map = loadArea(2);
const TOP = 39;
let f = 560;
let pc = 0;
const ex = m.hooks.exec;
m.hooks.exec = (p) => {
  ex?.(p);
  pc = p;
};
const w = m.hooks.write;
m.hooks.write = (a, v) => {
  w?.(a, v);
  if (a === 0xac && pc === 0xe653) console.log(`frame ${f}: next area ${v} (script $${(m.ram[0x6d] | (m.ram[0x6e] << 8)).toString(16)})`);
};
const camera = () => (m.ram[0x11] << 8) | m.ram[0x10];
const heroX = () => camera() + m.ram[0x270] * 2 + (m.ram[0x2e0] & 1);

// To the sewer: right until the area is 2 and set up.
while (m.ram[0xa6] !== 2 && f < 4000) m.frame(BUTTON.right), f++;
console.log(`frame ${f}: in the sewer`);
let checked = 0, bad = 0, lo = Infinity, hi = -Infinity, shot = 0;
const seen = new Set<number>();
for (let i = 0; i < 9000 && m.ram[0xa6] === 2; i++, f++) {
  m.ram[0x2c0] = 113;
  m.ram[0xb2] = BOUND;
  // Right, a jump every 48 frames held 20, a punch now and then; stand still when stuck.
  const k = i % 96;
  // At the right end (the red shaft, columns 54-56) up as well.
  const end = heroX() > 860;
  const pads = (end ? BUTTON.up | (k < 48 ? BUTTON.right : BUTTON.left) : BUTTON.right) | (k < 20 ? BUTTON.A : 0) | (k >= 60 && k < 64 ? BUTTON.B : 0);
  m.frame(pads);
  if (!(m.ram[0x32] & 0x08)) continue;
  const x = camera();
  lo = Math.min(lo, x);
  hi = Math.max(hi, x);
  // The field's tiles against the map (the plane x unrolled by the camera, as take-pack.ts).
  let frameBad = 0;
  for (let sy = TOP + 4; sy < 236; sy += 8) {
    const y = m.lineY[sy] % 240;
    if (y >= 208) continue;
    for (let sx = 2; sx < 256; sx += 8) {
      const plane = (m.lineX[sy] + sx) & 511;
      const mx = plane + Math.round((x + sx - plane) / 512) * 512;
      const b = blockAt(map, mx, y);
      if (b < 0) continue;
      checked++;
      seen.add(mx >> 4);
      const t = ppu.vram[ppu.bank(plane >> 8) + (y >> 3) * 32 + ((plane & 255) >> 3)];
      if (t !== tileOf(b, ((mx >> 3) & 1) | (((y >> 3) & 1) << 1))) frameBad++;
    }
  }
  bad += frameBad;
  if (i % 300 === 0) console.log(`  frame ${f}: camera ${x}, hero x ${heroX()}, mismatches this frame ${frameBad}`);
  if (shots && i % 300 === 0) writeFileSync(`${shots}/sewer-${String(shot++).padStart(2, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
const cols = [...seen].sort((a, b) => a - b);
console.log(`left the sewer at frame ${f} for area ${m.ram[0xa6]}; camera ${lo}-${hi}, columns seen ${cols[0]}-${cols[cols.length - 1]} (${cols.length}); ${checked} points checked, ${bad} off the map`);
