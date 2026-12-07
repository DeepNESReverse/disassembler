/**
 * Play level n of Raid 2020 to its end on the headless NES, without playing well (STATUS §2-§3).
 *
 *   node --experimental-strip-types --no-warnings src/visit.ts <n 1-6> [--every 120] [--max 20000] [--no-fire] [--mortal] [--fail] [--cells 3e2,3fc,b5,b6] [--quiet]
 *
 * - Power on and our pad script (fceux/own-raid-2020.fm2: Start on movie frame 15, A on 27, Start on
 *   478) gives the game's own way in: title → story → MISSION BRIEFING (scene $81) → level 1.
 * - Level n: the scene cell `$0500` holds the next scene (bit 7 = a text screen, `$81-$86` the six
 *   briefings; else a level 1-6), read at `$CEEF` (PRG 4EEF). The first time it is read with `$81`
 *   (movie frame 30) it is answered with `$80+n`: the game shows briefing n, then (its own table
 *   `$A86D,X`) level n.
 * - `immortal` (default): the hero's death routine `$DF13` is skipped (its `LDA $A7 / BNE → RTS`
 *   answered 1) and the health `$0507` reads as 20.
 * - `pass` (default): a level's end checks whether a "must be killed" object is left (`$E54B-$E575`)
 *   and if so goes to the level's retry text (`$05AA`, e.g. `$89` "...THE PIER IS STILL INFESTED")
 *   instead of the next briefing (`$05A9`); the failing branch `$E566` is jumped over (`--fail` keeps it).
 * - The pad: right held, B every other frame (B is the JUMP: `$FCBE`; the hero fires with A, `$D41F` /
 *   `$FC75`, src/ends/level-4.ts and level-6.ts); when the camera has not moved for 90 frames,
 *   up+left then up+right (no fire) are held for 30 frames each (level 1 ends by walking up into the
 *   BOAT SHOP's door).
 * - Prints the camera (`$03E2` page, `$03FC` fine) every --every frames, the frames the field
 *   scrolls/stops and the level's end (the next scene written to `$0500`); saves runs/visit/<n>-*.png
 *   (the briefing, the field's first frame, every 1500 frames, the end, the next screen).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { romFile } from './rom.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { flag, opt, positional } from '../libs/kit/src/experiments/args.ts';
import { HELPS } from './ends/index.ts';

export interface Cheats {
  /** The death routine $DF13 skipped and the health $0507 read as 20. Default on. */
  immortal?: boolean;
  /** A level's end goes to the next briefing even if a "must be killed" object is left. Default on. */
  pass?: boolean;
  /** B (the jump) every other frame. Default on. */
  fire?: boolean;
  /** The walking pad (right, B, up+right when stuck) from movie frame 490 on. Default on. */
  walk?: boolean;
  /** The hero is put at this screen x and Up is held on movie frames 510-599: a door near the
   * field's start (level 1's first shed, x $18: experiments/doors.ts). */
  enter?: number;
  /** Enter scene n (7-14: the caves, no briefing of their own) by writing n itself to `$0500` when the
   * game first reads it (movie frame 30); the pad script's later presses are then held back. */
  direct?: boolean;
}

/**
 * Per level, the helps that reach the level's end (by its own end condition) live in src/ends/level-<n>.ts.
 * Per level, how the walk is helped to cover the map (check.ts): `left` walks left (level 5 starts at
 * the map's right end, camera 1544 = `$A4AA` 193 tiles), `jump` presses A (named when A was taken for the jump: A fires) for `jump[1]` frames every
 * `jump[0]` frames, `glide` moves the camera on by a poke once the walk is stuck (level 3).
 */
export const VISITS: Record<number, { left?: boolean; jump?: [number, number]; glide?: boolean; up?: boolean }> = {
  // Level 3's pit is crossed by its help (src/ends/level-3.ts), not here.
  5: { left: true },
};

/** Per level: the door the hero walks up into to leave it once the field stops (hero x `$00B5`, y `$00B6`). */
export const LEVELS: { n: number; door?: { x: number; y: number } }[] = [{ n: 1, door: { x: 0xd0, y: 0x67 } }];

/** The camera: `$03E2` (page) × 256 + `$03FC` (fine x). */
export const camera = (ram: Uint8Array) => ram[0x3e2] * 256 + ram[0x3fc];

const at = (m: Run['m'], pc: number, prg: number) => pc === (0x8000 | (prg & 0x7fff)) && m.prgOffset(pc) === prg;

/** Power-on → briefing n → level n, with the cheats; `run.to(f)` plays on. */
export function intoLevel(n: number, cheats: Cheats = {}): Run {
  const { immortal = true, pass = true, fire = true, walk = true, direct = n > 6, enter } = cheats;
  const run = new Run();
  const m = run.m;
  let poked = n === 1;
  const help = walk ? HELPS[n] : undefined;
  m.hooks.exec = (pc) => {
    help?.exec?.(run, pc);
    if (m.pins.has(0xa7)) m.pins.delete(0xa7);
    if (immortal && at(m, pc, 0x5f13)) m.pins.set(0xa7, 1);
    if (pass && at(m, pc, 0x6566)) m.nes.cpu.pc = 0xe575;
    if (!poked && at(m, pc, 0x4eef) && m.ram[0x500] === 0x81) {
      poked = true;
      m.ram[0x500] = direct ? n : 0x80 + n;
    }
  };
  if (immortal) {
    m.pins.set(0x507, 0x14);
  }
  let still = 0;
  let lastCam = -1;
  let gliding = false;
  const glideTo = (romFile()[16 + 0x24b9 + n] ?? 32) * 8 - 256; // `$A4B9,X`: the map's width in tiles
  const door = LEVELS[n - 1]?.door;
  let lastY = -1;
  let yStill = 0;
  const prev = m.nes.beforeVblank!;
  m.nes.beforeVblank = () => {
    prev();
    // A scene entered directly is up from about movie frame 40: the pad script's Start on 478 (meant for
    // briefing 1) would pause it, so from the poke on the movie's pad is not let through.
    if (direct && poked && (!walk || run.frame < 489)) m.nes.buttons = 0;
    if (!walk || run.frame < 489) return;
    const cam = camera(m.ram);
    still = cam === lastCam ? still + 1 : 0;
    lastCam = cam;
    const y = m.ram[0xb6];
    yStill = y === lastY ? yStill + 1 : 0;
    lastY = y;
    if (enter !== undefined && run.frame >= 510 && run.frame < 600) {
      m.ram[0xb5] = enter;
      m.nes.buttons = 0x10;
      return;
    }
    const v = VISITS[n] ?? {};
    let b = (v.left ? 0x40 : 0x80) | (fire && run.frame % 2 ? 0x02 : 0);
    if (v.jump && run.frame % v.jump[0] < v.jump[1]) b |= 0x01;
    if (v.up && run.frame % 4 === 0) b |= 0x10;
    // Stuck where the field stops (not before it first scrolls: the first shed has a door too): up
    // (the pad's up is $10 here, $08 in the game's own $038D), no fire. Level 1's BOAT SHOP: the walk
    // stops at hero x $F0; walked up and left the hero is let in at x $D0, y $67 (level-end-try.ts).
    if (v.glide && (gliding || still > 90)) {
      gliding = true;
      const c = Math.min(m.ram[0x3e2] * 256 + m.ram[0x3e1] + 4, glideTo);
      m.ram[0x3e2] = c >> 8;
      m.ram[0x3e1] = c & 0xff;
      m.ram[0x3fc] = c & 0xff;
    }
    if (still > 90 && cam > 0 && door !== undefined) {
      // The thugs crowd the door and push the hero about: he is put at the door (x, y) every 30 frames.
      if (still % 30 === 0) (m.ram[0xb5] = door.x), (m.ram[0xb6] = door.y);
      b = 0x10;
    }
    if (help?.frame) b = help.frame(run, b);
    m.nes.buttons = b;
  };
  return run;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = Number(positional()[0] ?? 1);
  const every = Number(opt('every') ?? 120);
  const max = Number(opt('max') ?? 20000);
  const cells = (opt('cells') ?? '').split(',').filter(Boolean).map((c) => parseInt(c, 16));
  const quiet = flag('quiet');
  const run = intoLevel(n, { immortal: !flag('mortal'), fire: !flag('no-fire'), pass: !flag('fail') });
  const m = run.m;
  const dir = 'runs/visit';
  mkdirSync(dir, { recursive: true });
  const shot = (name: string) => writeFileSync(`${dir}/${n}-${name}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  const h = (c: number) => m.ram[c].toString(16).padStart(2, '0');
  let scene = -1;
  let briefAt = -1;
  let fieldFrom = -1;
  let endAt = -1;
  let lastCam = -1;
  let moving = false;
  let stillFor = 0;
  let maxCam = 0;
  for (let f = 1; f <= max; f++) {
    run.to(f);
    const s = m.ram[0x501];
    if (s !== scene) {
      console.log(`${f}: scene $0501=${h(0x501)} (${s & 0x80 ? 'text ' + (s & 0x7f) : 'level ' + s})`);
      scene = s;
      if (s === 0x80 + n) briefAt = f;
      if (s === n && fieldFrom < 0) fieldFrom = f;
      if (endAt > 0 && s !== n) { run.to(f + 300); shot('next'); break; }
    }
    if (f === briefAt + 400) shot('briefing'); // typed out by then
    if (fieldFrom < 0 || endAt > 0) continue;
    if (f === fieldFrom + 60) {
      // The picture's lines in groups of one scroll (x, y in the nametable plane) and PPUMASK.
      const g: string[] = [];
      for (let l = 1, a = 0; l <= 240; l++)
        if (l === 240 || m.lineX[l] !== m.lineX[a] || m.lineY[l] - m.lineY[a] !== l - a || m.lineMask[l] !== m.lineMask[a])
          g.push(`${a}-${l - 1}: x ${m.lineX[a]} y ${m.lineY[a]} mask ${m.lineMask[a].toString(16)}`), (a = l);
      console.log(`${f}: lines ${g.join(' | ')}`);
    }
    const cam = camera(m.ram);
    if (f === fieldFrom + 8) shot('field');
    // The field scrolls in steps (5 px every 4 frames on level 1): "stops" = 60 frames without a change.
    stillFor = cam === lastCam ? stillFor + 1 : 0;
    if (cam !== lastCam && !moving && lastCam >= 0) { moving = true; if (!quiet) console.log(`${f}: scrolls from camera ${lastCam}`); }
    else if (stillFor === 60 && moving) { moving = false; if (!quiet) console.log(`${f - 60}: stops at camera ${cam}`); }
    if (cam === lastCam) maxCam = Math.max(maxCam, cam); // the page and the fine byte are written apart: a value held 2 frames
    lastCam = cam;
    if (!quiet && (f - fieldFrom) % every === 0)
      console.log(`${f}: camera ${cam} ($03E2=${h(0x3e2)} $03FC=${h(0x3fc)}) hero x ${h(0xb5)} y ${h(0xb6)}` + cells.map((c) => ` $${c.toString(16)}=${h(c)}`).join(''));
    if ((f - fieldFrom) % 1500 === 0) shot(String(f));
    if (m.ram[0x500] && m.ram[0x500] !== n) {
      endAt = f;
      console.log(`${f}: level ${n} ends: next scene $0500=${h(0x500)} (success $05A9=${h(0x5a9)}, retry $05AA=${h(0x5aa)}), camera ${cam}, furthest ${maxCam}`);
      shot('end');
    }
  }
  console.log(`level ${n}: field from frame ${fieldFrom}, end ${endAt}, furthest camera ${maxCam} (+256 = the level's width in px)`);
}
