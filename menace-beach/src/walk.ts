/**
 * Our own way through a world, for the maps (the TAS stops after world 3, and FCEUX loses it in
 * world 3: STATUS §3): the run to a frame of the TAS, then the hero walks on his own.
 *
 * - He cannot die: the hearts `$0174` (15 = three) and the lives `$0176` are put back to full after
 *   every instruction the CPU runs.
 * - `world`: the world to go to, 1-12. The world number `$0044` (0 for world 1) is a script
 *   variable the script adds 1 to as a world ends (`$E363`, movie frame 1996 after world 1); set to
 *   world - 2 just before, the next world loaded is `world`.
 * - The pad: right held, B (the TAS mashes it) every other frame, and A (jump) when the camera has
 *   not moved for a while — held longer each time it stays stuck, then a step back to take a run.
 *
 * It stops when the world number changes again (the world is done) or after `limit` frames. Out:
 * the pads it pressed (`<out>/pads.json`, movie frame → pad, from `from` on), a still every `every`
 * frames, and the camera's progress.
 *   node --experimental-strip-types --no-warnings src/walk.ts <out dir> [--from F] [--world N] [--limit F] [--every F]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const args = process.argv.slice(2);
const dir = args[0];
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const from = opt('--from', 1990);
const world = opt('--world', 0);
const limit = opt('--limit', 12000);
const every = opt('--every', 300);
/** `--shots a:b:step`: stills of movie frames a to b, every step, besides `every`'s. */
const [shotFrom, shotTo, shotStep] = (args.includes('--shots') ? args[args.indexOf('--shots') + 1] : '0:0:1').split(':').map(Number);
const kill = args.includes('--kill');
/** `--b`: B every other frame, as the TAS mashes it. Off by default: it kept him off the crates. */
const bMash = args.includes('--b');
const keepKinds = new Set(
  (args.includes('--keep') ? args[args.indexOf('--keep') + 1] : '')
    .split(',')
    .filter(Boolean)
    .map((h) => parseInt(h, 16))
);
mkdirSync(dir, { recursive: true });

export const HEARTS = 0x174;
export const LIVES = 0x176;
export const WORLD = 0x44;
const A = 1;
const B = 2;
const RIGHT = 128;
const LEFT = 64;

const run = new Run();
run.to(from);
const m = run.m;
// Put back after every instruction, not only answered on reads: a read pin left the hearts the
// game wrote, 0 when the fat man of world 3 sat on the hero, and he died (`--shots 5100:5300:20`).
const keep = m.hooks.step;
m.hooks.step = (pc, op) => {
  keep?.(pc, op);
  if (m.ram[HEARTS] !== 15) m.ram[HEARTS] = 15;
  if (m.ram[LIVES] !== 4) m.ram[LIVES] = 4;
};
if (world) m.ram[WORLD] = world - 2;
const startWorld = m.ram[WORLD];

/** The camera's x over the whole world: the plane x of a line under the status bar, unwrapped. */
let camera = 0;
let lastX = m.lineX[120];
const pads: number[] = [];
let stuck = 0;
let jump = 0;
let back = 0;
let tries = 0;
let bestCamera = 0;
const shot = (name: string) => writeFileSync(join(dir, `${name}.png`), encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
const log: string[] = [];
for (let i = 0; i < limit; i++) {
  let pad = RIGHT | (bMash && i & 1 ? B : 0);
  if (back > 0) {
    pad = LEFT;
    back--;
  } else if (jump > 0) {
    // A held from the jump's first frame: the longer, the higher; released for a frame between
    // two jumps so the next one is a new press.
    pad = RIGHT | (jump > 1 ? A : 0);
    jump--;
  } else if (stuck > 24) {
    tries++;
    jump = 14 + 8 * (tries % 3);
    if (tries % 4 === 3) back = 24;
    stuck = 0;
  }
  // Pads take over at FCEUX's frame start as the run's own do: the pad of the next movie frame.
  run.pads[run.frame + 1] = pad;
  pads.push(pad);
  run.to(run.frame + 1);
  // `--kill`: every object but the hero (slot 0) freed as soon as it is there (`$04D0,X` = $FF,
  // `slot-kill-try.ts`); `--keep k,…` (hex) spares those kinds.
  if (kill) {
    for (let s = 1; s < 16; s++) {
      const kind = m.ram[0x4d0 + s];
      if (kind !== 0xff && !keepKinds.has(kind)) m.ram[0x4d0 + s] = 0xff;
    }
  }
  const x = m.lineX[120];
  const dx = ((x - lastX + 768) % 512) - 256;
  lastX = x;
  camera += dx;
  if (camera > bestCamera + 2) {
    bestCamera = camera;
    stuck = 0;
    tries = 0;
  } else stuck++;
  if (run.frame >= shotFrom && run.frame <= shotTo && (run.frame - shotFrom) % shotStep === 0) {
    shot(`s${String(run.frame).padStart(5, '0')}`);
    log.push(`frame ${run.frame}: hearts written ${m.ram[HEARTS]}, lives written ${m.ram[LIVES]}`);
  }
  if (i % every === 0) {
    shot(`f${String(run.frame).padStart(5, '0')}`);
    log.push(`frame ${run.frame}: camera ${camera}, world $44=${m.ram[WORLD]}, hearts written ${m.ram[HEARTS]}`);
  }
  if (m.ram[WORLD] !== startWorld && m.ram[WORLD] !== 0xff) {
    log.push(`frame ${run.frame}: the world number went ${startWorld} → ${m.ram[WORLD]}: world done`);
    shot(`f${String(run.frame).padStart(5, '0')}-done`);
    break;
  }
}
writeFileSync(join(dir, 'pads.json'), JSON.stringify({ from, world, pads }));
writeFileSync(join(dir, 'log.txt'), log.join('\n') + '\n');
console.log(log.slice(-6).join('\n'));
