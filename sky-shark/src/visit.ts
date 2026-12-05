/**
 * Fly stage n of Sky Shark to its end on the headless NES, without playing (STATUS §2-§3).
 *
 *   node --experimental-strip-types --no-warnings src/visit.ts <n 1-5> [--every 60] [--max 16000] [--after 600] [--fire] [--drain] [--mortal] [--quiet]
 *
 * - Power on and our pad script (fceux/own-sky-shark.fm2: Start on movie frames 20-21) starts a new
 *   game; the new game's start (bank 0 `$804F LDX #$DF / $8051 LDY #$DF`, kept in `$47/$49` and
 *   handed to the loader `$9E39` in bank 2) is given stage n's camera instead: X/Y are set when the
 *   CPU reaches `$8053`. Before that (frame 30, after `$801E` zeroed them on frame 24) `$005F` (the
 *   restart section the loader copies to `$005E`, `$9EA3`), `$0057` (the palette it starts with,
 *   `$9F42`) and `$0061` (the stage, 0-4) are poked.
 *   Stage 1 needs nothing: its start is the game's own.
 * - `$00BE` is held at `$80`: the hit routine `$8FF3` (bank 1) returns at once, the plane can't die
 *   (`--mortal` turns it off). `--fire` shoots (A every other frame); `--drain` also sets every
 *   object's health `$0554+slot` to 0 each frame, so the first shot that touches it destroys it.
 * - Plays until the stage ends: it lands on a runway (the scroll stops with `$0013` = `$1F`, "WELL
 *   DONE", then the game writes the next stage to `$0061`). Stage 5 stops under the bomber until it is
 *   destroyed (`--drain`); without that the run ends `--after` frames into the stop. With it the
 *   scroll goes on to camera `$8000`, wraps to `$D0DF` (`$A037`) and lands on stage 1's last runway.
 * - Prints the camera `$0028:$0027` (the map position, counting down), the field's first-line y and
 *   the section `$005E` every `--every` frames, then the stage: its scroll (frames; pixels = camera
 *   steps), where the field stood still, the landing and the end; writes runs/visit/<n>-<frame>.png
 *   at the start (the first frame the field scrolls), the middle, the landing (or stop) and the end.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { opt, positional } from '../libs/kit/src/experiments/args.ts';

/** Each stage's first scrolling camera, section and palette (`$59`), as the game reaches them (camera-track.ts, stage-starts.ts). */
export const STAGES = [
  { n: 1, camera: 0xdeff, section: 0x00, palette: 0x02 },
  { n: 2, camera: 0xcf62, section: 0x02, palette: 0x12 },
  { n: 3, camera: 0xbd22, section: 0x0b, palette: 0x0e },
  { n: 4, camera: 0xac22, section: 0x08, palette: 0x18 },
  { n: 5, camera: 0x97b2, section: 0x09, palette: 0x1a },
];

export interface Cheats {
  /** `$00BE` held at `$80`: the hit routine `$8FF3` returns at once (default on). */
  immortal?: boolean;
  /** A pressed every other frame from frame 400 on: the plane shoots. */
  fire?: boolean;
  /**
   * Every frame from 400 on, each object's health `$0554+slot` (slots 1-23) that is 0-127 is set to
   * 0: the next shot that touches it destroys it (`$82D4-$82DE`; a negative health is a part shots
   * pass through and stays), and the plane is steered under the nearest such object. Implies `fire`.
   */
  drain?: boolean;
}

/** The objects' health: `$0554,Y`, Y = the slot 1-23 (the shot loop `$8276-$830A`, bank 1). */
export const HEALTH = 0x554;

/** Power on, the pad script's Start, and stage n's start poked in, with the cheats. */
export function intoStage(n: number, cheats: Cheats = {}): Run {
  const { immortal = true, drain = false } = cheats;
  const fire = cheats.fire || drain;
  const s = STAGES[n - 1];
  const run = new Run();
  const m = run.m;
  if (immortal) m.pins.set(0xbe, 0x80);
  if (fire || drain) {
    const pads = m.nes.beforeVblank!;
    m.nes.beforeVblank = () => {
      pads();
      if (fire && run.frame >= 400 && run.frame % 2 === 0) m.nes.buttons |= 0x01; // A
      if (!drain || run.frame < 400) return;
      // Health to 0, and the plane steered (left/right on the pad) under the nearest object that a
      // shot can hit: the shots fly straight up, and a stage's last object (stage 5's bomber,
      // slot 23, health $64) stays out of their way otherwise.
      let best = -1;
      for (let y = 1; y <= 0x17; y++) {
        if (m.ram[0x300 + y] >= 0x80 || m.ram[HEALTH + y] >= 0x80) continue;
        m.ram[HEALTH + y] = 0;
        const d = Math.abs(m.ram[0x318 + y] - m.ram[0x318]);
        if (best < 0 || d < Math.abs(m.ram[0x318 + best] - m.ram[0x318])) best = y;
      }
      if (best > 0) {
        const want = m.ram[0x318 + best] + 4;
        if (want < m.ram[0x318] - 2) m.nes.buttons |= 0x40; // left
        else if (want > m.ram[0x318] + 2) m.nes.buttons |= 0x80; // right
        // … and kept 48 lines below it (a shot hits only an object above it, `$82B5-$82BF`).
        const below = Math.min(m.ram[0x330 + best] + 0x30, 0xb0);
        if (m.ram[0x330] < below - 2) m.nes.buttons |= 0x20; // down
        else if (m.ram[0x330] > below + 2) m.nes.buttons |= 0x10; // up
      }
    };
  }
  if (n > 1) {
    run.to(30);
    m.ram[0x5f] = s.section;
    m.ram[0x61] = n - 1;
    m.ram[0x57] = s.palette; // the loader's palette ($9F42: $57 → $59, its pointer at $A501)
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
  const cheats: Cheats = {
    immortal: !process.argv.includes('--mortal'),
    fire: process.argv.includes('--fire'),
    drain: process.argv.includes('--drain'),
  };
  const run = intoStage(n, cheats);
  const m = run.m;
  const r = m.ram;
  const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
  const cam = () => (r[0x28] << 8) | r[0x27];
  const dir = 'runs/visit';
  mkdirSync(dir, { recursive: true });
  const frames: { f: number; cam: number; y: number }[] = [];
  let first = -1; // the first frame the field scrolls
  let land = -1; // the scroll stopped for the landing ($13 = $1F)
  let end = -1; // $0061 moved on (or, stage 5 without --drain, `after` frames into the bomber's stop)
  let lastY = -1;
  let stillFor = 0;
  let px = 0; // camera steps, one pixel each (the camera wraps $8000 → $D0DF after stage 5)
  let prevCam = -1;
  const stands: [number, number][] = []; // 120+ frames the field stood still before the landing
  for (let f = 200; f <= max; f++) {
    run.to(f);
    const y = m.lineY[0];
    if (y === lastY) stillFor++;
    else {
      if (first >= 0 && land < 0 && stillFor >= 120) stands.push([f - stillFor, f - 1]);
      stillFor = 0;
    }
    if (first < 0 && lastY >= 0 && y !== lastY && f > 300) first = f;
    lastY = y;
    if (first >= 0) {
      frames.push({ f, cam: cam(), y });
      if (prevCam >= 0 && cam() !== prevCam && land < 0) px++;
      prevCam = cam();
    }
    if (!quiet && every && f % every === 0)
      console.log(`frame ${f}: camera $${h(cam(), 4)} y ${y} section ${h(r[0x5e])} $13 ${h(r[0x13])} stage ${r[0x61] + 1}`);
    if (first >= 0 && land < 0 && r[0x13] === 0x1f) land = f;
    if (land >= 0 && r[0x61] !== n - 1) {
      end = f;
      break;
    }
    if (n === 5 && !cheats.drain && land < 0 && stillFor === after) {
      end = f;
      break;
    }
  }
  if (first < 0 || end < 0) throw new Error(`stage ${n}: no end by frame ${max} (first ${first}, landing ${land})`);
  const stop = land >= 0 ? land : end - after;
  if (land < 0) stands.push([stop, end]);
  const atStop = frames.find((x) => x.f === stop)!;
  const startCam = frames[0].cam;
  // The stills: replay to the four frames (the run only goes forward: a second pass).
  const shots = [first, Math.round((first + stop) / 2), stop, end - 1];
  const again = intoStage(n, cheats);
  for (const f of shots) {
    again.to(f);
    writeFileSync(`${dir}/${n}-${f}.png`, encodePng(again.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  console.log(
    `stage ${n}: scrolls from frame ${first} (camera $${h(startCam, 4)}) to frame ${stop} (camera $${h(atStop.cam, 4)}): ` +
      `${px} px in ${stop - first} frames` +
      (stands.length ? `; the field stood still on frames ${stands.map(([a, b]) => `${a}-${b}`).join(', ')}` : '') +
      (land >= 0
        ? `; lands on frame ${land}, ends on frame ${end} ($0061 = ${r[0x61]}: the next stage)`
        : `; no landing: stopped under the bomber, ended ${after} frames into the stop`) +
      `; stills ${shots.map((f) => `${dir}/${n}-${f}.png`).join(' ')}`,
  );
}
