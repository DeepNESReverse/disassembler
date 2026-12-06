/**
 * Through the game's own doors on level 1 without walking there (STATUS §4): for each step the camera
 * `$E6/$E7` is moved so that the door routine's column (`$00/$01` as `$D9C7`/`$DBD8`/`$C5CA`/`$DEB0`/
 * `$DF9E` see it) is the door's, then Up (or Down, `d`; held 12 frames, `h`) is pressed; `p` holds the
 * door tile `$05F1` at $FF (an office door, `$DC4D`). `R<n>`/`L<n>`: walk n frames, print `$E6`'s range.
 * CA2=<col> turns the next street → corridor transition into one to sewer column <col> (at `$DA09`,
 * LIGHT=1 sets `$06DA`). Prints the state, CHR, palette, and the nametable rows matched against the map.
 *   node --experimental-strip-types --no-warnings src/experiments/door-visit.ts 20,17p,R400 out.png 0 100
 * (street door $020 → corridor $006; corridor door $017 → office $010; walk right 400 frames)
 */
import { writeFileSync } from 'node:fs';
import { Visit, BUTTON } from '../visit.ts';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';
const v = new Visit(1);
const r = v.m.ram;
const door = parseInt(process.argv[2], 16);
const e6 = () => r[0xe6] | r[0xe7] << 8;
const st = () => `ca ${r[0xca]} e6 ${e6().toString(16)} cam ${(r[6] | r[7] << 8).toString(16)} y ${r[8]} lim ${(r[0x520] | r[0x521] << 8).toString(16)}-${(r[0x522] | r[0x523] << 8).toString(16)} 61d ${r[0x61d]} 7c5 ${r[0x7c5].toString(16)} c1 ${r[0xc1].toString(16)} f1 ${r[0x5f1].toString(16)}`;
let seen = -1;
const ex = v.m.hooks.exec;
v.m.hooks.exec = (p) => { ex?.(p); if (p === 0xdbd8 || p === 0xd9c7 || p === 0xc5ca || p === 0xdd94 || p === 0xdf9e || p === 0xdeb0) seen = r[0] | r[1] << 8; };
const pcol = () => seen;
const over = process.env.CA2 ? parseInt(process.env.CA2, 16) : -1;
const ex2 = v.m.hooks.exec;
v.m.hooks.exec = (p) => { ex2?.(p); if (over >= 0 && p === 0xda09) { r[0xca] = 2; r[0] = (over + 7) & 255; r[1] = (over + 7) >> 8; r[0x6da] = Number(process.env.LIGHT ?? 0); } };
for (const step of process.argv[2].split(',')) {
  if (step.startsWith('R') || step.startsWith('L')) { const n = Number(step.slice(1)); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { v.press(step[0] === 'R' ? BUTTON.right : BUTTON.left, 1); const e = e6() << 16 >> 16; lo = Math.min(lo, e); hi = Math.max(hi, e); } console.log(step, 'e6 range', lo.toString(16), hi.toString(16), st()); continue; }
  const door = parseInt(step, 16), key = step.includes('d') ? BUTTON.down : BUTTON.up;
  const ca0 = r[0xca], l0 = r[0x520] | r[0x521] << 8, d0 = r[0x61d];
  if (step.includes('p')) v.m.pins.set(0x5f1, 0xff);
  const moved = () => r[0xca] !== ca0 || (r[0x520] | r[0x521] << 8) !== l0 || r[0x61d] !== d0;
  for (let t = 0; t < 30 && !moved(); t++) {
    seen = -1; v.press(key, step.includes("h") ? 12 : 1).wait(3);
    if (moved() || seen < 0) continue;
    const c = (e6() + ((door - seen) << 16 >> 16)) & 0xffff; r[0xe6] = c & 255; r[0xe7] = c >> 8;
  }
  if (step.includes('p')) v.m.pins.delete(0x5f1);
  for (let k = 0; k < 40; k++) v.wait(10);
console.log(step, 'pcol', pcol().toString(16), st());
}
writeFileSync(process.argv[3], encodePng(v.m.ppu.pixels, WIDTH, HEIGHT, 1));
const mp = v.m.nes.mapper as unknown as { chrAt(a: number): number };
console.log('chr', [0,1,2,3,4,5,6,7].map((i) => (mp.chrAt(i * 0x400) >> 10).toString(16)).join(' '), 'pal', [...v.m.ppu.palette].map((x) => x.toString(16).padStart(2, '0')).join(''), 'ctrl', v.m.ppu.ctrl.toString(16));
const rows: string[] = []; for (let l = 0; l < 240; l += 16) rows.push(`${l}:${v.m.lineX[l]},${v.m.lineY[l]}`); console.log('scroll', rows.join(' '));
import { mapPointer, stripBank } from '../level.ts';
import { tilesOf } from '../render.ts';
{
  const ca = r[0xca];
  const C0 = Number(process.argv[4] ?? 0), C1 = Number(process.argv[5] ?? 200);
  const t = tilesOf(mapPointer(ca, r[0x526]), stripBank(ca, (r[0x61d] | r[0x61e]) !== 0), C0, C1);
  const ppu = v.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
  // NT plane 64 x 30 (nt0 | nt1); for every row with tiles, the best (dy, column) jointly
  const plane = (x: number, y: number) => ppu.vram[ppu.bank((x >> 5) & 1) + y * 32 + (x & 31)];
  const used: number[] = []; for (let y = 0; y < 30; y++) { let nz = 0; for (let x = 0; x < 64; x++) if (plane(x, y)) nz++; if (nz > 4) used.push(y); }
  let best = { ok: -1, dy: 0, c: 0, x0: 0, n: 0 };
  for (let dy = -10; dy <= 10; dy++) for (let x0 = 0; x0 < 64; x0 += 2) for (let c = 0; c + 16 <= C1 - C0; c++) {
    let ok = 0, n = 0;
    for (const y of used) { const my = y + dy; if (my < 0 || my >= 28) continue; for (let k = 0; k < 32; k++) { n++; if (plane(x0 + k, y) === t.tiles[my * t.w + c * 2 + k]) ok++; } }
    if (n >= 32 * 4 && ok / n > best.ok / Math.max(1, best.n)) best = { ok, dy, c: C0 + c, x0, n };
  }
  console.log('nt rows used', used.join(','), 'best: nt row y = map row y+(' + best.dy + '), plane tile x', best.x0, '= map col', best.c, best.ok + '/' + best.n);
}
