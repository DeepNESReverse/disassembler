/**
 * Fly stage n of Sky Shark to its end on the headless NES, without playing (STATUS §2-§3).
 *
 *   node --experimental-strip-types --no-warnings src/visit.ts <n 1-5> [--every 60] [--max 16000] [--after 600] [--fire] [--quiet]
 *
 * - Power on and our pad script (fceux/own-sky-shark.fm2: Start on movie frames 20-21) starts a new
 *   game; the new game's start (bank 0 `$804F LDX #$DF / $8051 LDY #$DF`, kept in `$47/$49` and
 *   handed to the loader `$9E39` in bank 2) is given stage n's camera instead: X/Y are set when the
 *   CPU reaches `$8053`. Before that (frame 30, after `$801E` zeroed them on frame 24) `$005F` (the
 *   restart section the loader copies to `$005E`, `$9EA3`) and `$0061` (the stage, 0-4) are poked.
 *   Stage 1 needs nothing: its start is the game's own.
 * - `$00BE` is held at `$80`: the hit routine `$8FF3` (bank 1) returns at once, the plane can't die.
 * - Plays with no buttons until the stage ends: stages 1-4 land on a runway (the scroll stops with
 *   `$0013` = `$1F`, "WELL DONE", then the game writes the next stage to `$0061`); stage 5 stops at
 *   the bomber (the field stands still) — the run ends `--after` frames into the stop.
 * - Prints the camera `$0028:$0027` (the map position, counting down), the field's first-line y and
 *   the section `$005E` every `--every` frames; writes runs/visit/<n>-<frame>.png at the start
 *   (the first frame the field scrolls), the middle, the stop and the end.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { opt, positional } from '../libs/kit/src/experiments/args.ts';

/** Each stage's first scrolling camera and section, as the game reaches them (camera-track.ts). */
export const STAGES = [
  { n: 1, camera: 0xdeff, section: 0x00 },
  { n: 2, camera: 0xcf62, section: 0x02 },
  { n: 3, camera: 0xbd22, section: 0x0b },
  { n: 4, camera: 0xac22, section: 0x08 },
  { n: 5, camera: 0x97b2, section: 0x09 },
];

/**
 * Power on, the pad script's Start, and stage n's start poked in; the plane kept alive. `fire`: A
 * pressed every other frame from frame 400 on (the plane shoots; nothing else is pressed).
 */
export function intoStage(n: number, fire = false): Run {
  const s = STAGES[n - 1];
  const run = new Run();
  const m = run.m;
  m.pins.set(0xbe, 0x80);
  if (fire) {
    const pads = m.nes.beforeVblank!;
    m.nes.beforeVblank = () => {
      pads();
      if (run.frame >= 400 && run.frame % 2 === 0) m.nes.buttons |= 0x01; // A
    };
  }
  if (n > 1) {
    run.to(30);
    m.ram[0x5f] = s.section;
    m.ram[0x61] = n - 1;
    // The loader draws 224 lines up from here before the scroll starts. Its ring slot starts at $DF
    // ($9ECA) and steps with the camera, and a map row is 16 camera steps whose first and last bytes
    // are the palette and the section (`$9FA9`, `$9FD1`): the camera must start ≡ $F (mod 16) like
    // the game's own $DFDF, so the start is moved up to the row's end (up to 15 px before the stage).
    const start = (s.camera + 0xe0) | 0x0f;
    m.hooks.exec = (pc) => {
      if (pc === 0x8053 && m.prgOffset(pc) === 0x53) {
        m.cpu.x = start & 0xff;
        m.cpu.y = start >> 8;
      }
    };
  }
  return run;
}

const isMain = process.argv[1]?.endsWith('visit.ts');
if (isMain) {
  const n = Number(positional()[0]);
  if (!(n >= 1 && n <= 5)) throw new Error('usage: visit.ts <stage 1-5>');
  const every = Number(opt('every') ?? 60);
  const max = Number(opt('max') ?? 16000);
  const after = Number(opt('after') ?? 600);
  const quiet = process.argv.includes('--quiet');
  const fire = process.argv.includes('--fire');
  const run = intoStage(n, fire);
  const m = run.m;
  const r = m.ram;
  const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
  const cam = () => (r[0x28] << 8) | r[0x27];
  const dir = 'runs/visit';
  mkdirSync(dir, { recursive: true });
  const still = (f: number) => writeFileSync(`${dir}/${n}-${f}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  const frames: { f: number; cam: number; y: number }[] = [];
  let first = -1;
  let stop = -1;
  let end = -1;
  let lastY = -1;
  let stillFor = 0;
  for (let f = 200; f <= max; f++) {
    run.to(f);
    const y = m.lineY[0];
    stillFor = y === lastY ? stillFor + 1 : 0;
    if (first < 0 && lastY >= 0 && y !== lastY && f > 300) first = f;
    lastY = y;
    if (first >= 0) frames.push({ f, cam: cam(), y });
    if (!quiet && every && f % every === 0)
      console.log(`frame ${f}: camera $${h(cam(), 4)} y ${y} section ${h(r[0x5e])} $13 ${h(r[0x13])} stage ${r[0x61] + 1}`);
    if (first >= 0 && stop < 0 && (r[0x13] === 0x1f || stillFor === 300)) stop = r[0x13] === 0x1f ? f : f - 300;
    if (stop >= 0 && n < 5 && r[0x61] !== n - 1) { end = f; break; }
    if (stop >= 0 && n === 5 && f - stop >= after) { end = f; break; }
  }
  if (first < 0 || stop < 0 || end < 0) throw new Error(`stage ${n}: no end by frame ${max} (first ${first}, stop ${stop})`);
  const atStop = frames.find((x) => x.f === stop)!;
  const startCam = frames[0].cam;
  // The stills: replay to the four frames (the run only goes forward: a second pass).
  const shots = [first, Math.round((first + stop) / 2), stop, end - 1];
  const again = intoStage(n, fire);
  for (const f of shots) {
    again.to(f);
    writeFileSync(`${dir}/${n}-${f}.png`, encodePng(again.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  void still;
  console.log(
    `stage ${n}: scrolls from frame ${first} (camera $${h(startCam, 4)}) to frame ${stop} (camera $${h(atStop.cam, 4)}): ` +
      `${startCam - atStop.cam} px in ${stop - first} frames; ends on frame ${end}` +
      (n < 5 ? ` ($0061 = ${r[0x61]}: the next stage)` : ` (${end - stop} frames into the stop)`) +
      `; stills ${shots.map((f) => `${dir}/${n}-${f}.png`).join(' ')}`,
  );
}
