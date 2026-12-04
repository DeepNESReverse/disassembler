/**
 * Every floor visited whole on the headless NES (STATUS §8): a new game started on floor k (the
 * floor-select code at `$977F`), John walking through walls (no-clip, `$E1DD`), untouchable
 * (`$00A5` held at 5, Whipon's code) and the clock stopped (Galoob's AVUNGPSZ), led along rows
 * across the floor by an autopilot reading his place (`$A1/$A2`, `$A3/$A4`). Every frame is checked
 * against the decoded floor (check.ts); the tiles shown as decoded are kept.
 *   node --experimental-strip-types --no-warnings src/sweep.ts [k …]
 * Out: out/levels/seen-<k>.json (the tiles seen, as tx + ty × width), a picture every 600 frames in
 * runs/sweep-<k>/ and the check's report.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';
import { decode, gameGenie } from './game-genie.ts';
import { Checker } from './check.ts';
import { floor, FLOORS } from './level.ts';
import { BUTTON } from './machine.ts';

/**
 * No-clip: the wall check's result made 0 (`$E1DD` `STA $B7` → `LDA #$00`), and no fall where there
 * is no room (`$F43C` `LDA $CC` → `LDA #$CC`: `$CC` = 0, outside every room, is state `$0B`, death).
 */
export const NOCLIP = ['OXSVIPSE', 'AESVTPNL', 'OZUNGGSX'];
export const NO_CLOCK = 'AVUNGPSZ';
/** The stairs not taken (for the sweep): `$AE80` `CMP #$08` (a stairs cell, `$B9` = 8, is state 8) made `CMP #$FF`. */
export const NO_STAIRS = 'NNEZOVAE';
/** The lift's panel not opened (for the sweep): `$AF37` `CMP #$81` (room `$81`, `$CC`, is state 3) made `CMP #$FF`. */
export const NO_LIFT = 'NYUXEYOE';
/** The other lift (floors 30-34, on the left) not opened: `$AECA` `CMP #$80` (room `$80` is state 2) made `CMP #$FF`. */
export const NO_LOW_LIFT = 'NNKXUTEE';
/** Hans and Holly's scene on floor 30 not set off: `$AF9A` `CMP #$85` (room `$85`) made `CMP #$FF`. */
export const NO_HANS = 'NNOXUYSE';

const START = 215; // the TAS's presses up to the game's start (the floor index is set on 205)
const STEP_Y = Number(process.env.STEP_Y ?? 64);
const MARGIN = 12;

export function sweep(k: number, opts: { shots?: boolean } = {}) {
  const f = floor(k);
  const run = new Run();
  gameGenie(run.m, [{ address: 0x977f, value: k, compare: 0x05 }, ...[...NOCLIP, NO_CLOCK, NO_STAIRS, NO_LIFT, NO_LOW_LIFT, NO_HANS].map(decode)]);
  const check = new Checker(run.m);
  // WHO=ac,49a: every write to those cells, with the instruction.
  const who = new Set((process.env.WHO ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16)));
  if (who.size) {
    let pc = 0;
    run.m.hooks.exec = (p) => (pc = p);
    run.m.hooks.write = (a, v) => {
      if (who.has(a)) console.log(`  $${a.toString(16)}=${v} at $${pc.toString(16)} (prg ${run.m.prgOffset(pc).toString(16)})`);
    };
  }
  run.pads.length = START;
  run.to(START);
  // Once on the floor, the cell type under John (`$B9`: 4-8 the stairs' cells, `$AE80`, `$ADF6` …)
  // reads 0, so no stairs or other cell takes him off it.
  run.m.pins.set(0xb9, 0);
  // The rows: from the top to the bottom of the floor, left to right then back.
  const W = f.w * 16;
  const H = f.h * 16;
  const targets: [number, number][] = [];
  let dir = 1;
  for (let y = MARGIN; y <= H - MARGIN; y += STEP_Y) {
    targets.push(dir > 0 ? [MARGIN, y] : [W - MARGIN, y], dir > 0 ? [W - MARGIN, y] : [MARGIN, y]);
    dir = -dir;
  }
  targets.push([MARGIN, H - MARGIN], [W - MARGIN, H - MARGIN]);
  const dirShots = `runs/sweep-${k}`;
  if (opts.shots) mkdirSync(dirShots, { recursive: true });
  let t = 0;
  let still = 0;
  let last = -1;
  let frames = 0;
  const left: string[] = [];
  // A target John stopped short of (a scene holding him, as Hans's on floor 30) is tried once more
  // at the end, with the row before it.
  const retried = new Set<number>();
  while (t < targets.length && frames < 40000) {
    const r = run.m.ram;
    r[0xa5] = 5;
    const x = r[0xa1] + 256 * r[0xa2];
    const y = r[0xa3] + 240 * r[0xa4];
    const [tx, ty] = targets[t];
    let pad = 0;
    if (tx > x + 2) pad |= BUTTON.right;
    if (tx < x - 2) pad |= BUTTON.left;
    if (ty > y + 2) pad |= BUTTON.down;
    if (ty < y - 2) pad |= BUTTON.up;
    const here = x * 4096 + y;
    still = here === last ? still + 1 : 0;
    last = here;
    if (!pad || still > 240) {
      if (pad) left.push(`(${tx},${ty}) stopped at (${x},${y})`);
      if (pad && !retried.has(t) && t < targets.length - 2) {
        retried.add(t);
        targets.push(targets[Math.max(0, t - 1)], targets[t]);
      }
      t++;
      still = 0;
      continue;
    }
    run.pads.push(pad);
    run.to(run.pads.length - 1);
    frames++;
    if (r[0x497] !== k) {
      left.push(`floor left for ${r[0x497]} at (${x},${y}), frame ${frames}`);
      break;
    }
    check.frame(`sweep ${frames}`);
    if (process.env.TRACE && frames <= Number(process.env.TRACE)) console.log(`${frames}: pad ${pad} x ${x} y ${y} ac ${r[0xac]} a5 ${r[0xa5]} 9e ${r[0x9e]} af ${r[0xaf]} b0 ${r[0xb0]} ad ${r[0xad]} 798 ${r[0x798]}`);
    if (opts.shots && frames % 600 === 0) writeFileSync(`${dirShots}/${String(frames).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  return { check, frames, left, f };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = process.argv.slice(2).map(Number);
  for (let k = 0; k < FLOORS; k++) {
    if (want.length && !want.includes(k)) continue;
    const { check, frames, left } = sweep(k, { shots: !!process.env.SHOTS });
    console.log(`floor ${k}: ${frames} frames walked`);
    for (const l of left.slice(0, 6)) console.log(`   ${l}`);
    check.report();
    const s = check.stats.get(k);
    if (s) writeFileSync(`out/levels/seen-${k}.json`, JSON.stringify([...s.seen].sort((a, b) => a - b)));
  }
}
