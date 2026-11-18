/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — nes-explorer's core from a frame of the run
 * (in step with FCEUX, STATUS §1), the codes on, the pads scripted — so a visitor sees at once what a
 * code does (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/circus-charlie)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the stage starts as stills. RoboCop 3's src/hacks.ts is the model.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core, parseRom, type CoreState } from '../libs/nes-explorer/src/core/core.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { cheats } from './cheats.ts';
import { decode, gameGenie } from './game-genie.ts';
import { readMovie } from './movie.ts';
import { romFile } from './rom.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const only = process.argv[3]?.split(',');

const A = 0x01, RIGHT = 0x80;
/** A pad script: [frames, buttons] in turn; -1 keeps the run's own pads for those frames. */
type Pads = [number, number][];

interface Clip {
  /** The run's frame (movie frame, 1-based) the clip starts from, the pads from there, the frames shown. */
  from: number;
  pads: Pads;
  show: [number, number];
  poster: number;
  /** The lines shown, [first, count]. */
  band: [number, number];
  /** The game above and with the hack below, the same frames, a grey line between. */
  compare?: boolean;
  /** Instead: several runs side by side (`side`) or one above the other, each its own cheats. */
  variants?: string[][];
  side?: boolean;
  cols?: [number, number];
  labels?: string[];
  labelsBelow?: boolean;
  caption?: string;
}
interface Hack {
  id: string;
  of: string[];
  name: string;
  gives: string;
  game: string;
  clip?: Clip;
}

const KNOWN = 'A code known for the game (Almar’s Guides’ list for Circus Charlie (Japan)), checked on the cartridge.';
const HACKS: Hack[] = [
  {
    id: 'start',
    of: ['stage-2', 'stage-3', 'stage-4', 'stage-5'],
    name: 'Start on any stage',
    gives: 'A new game begins on the stage you pick — the tightrope, the balls, the horse or the trapeze — and its number shows on the status bar. The stages after it follow as in the game.',
    game: 'Always the lion and the fire rings first, and every stage in turn.',
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Lives never run out',
    gives: 'A life lost leaves the lives as they were: the stage starts again from the last board passed, for as long as you like.',
    game: 'Each fall, touch or time-out costs a life; with none left the game is over.',
    // Stage 1, Right held from its start: the lion runs into the first fire ring (frame 395). The life
    // is taken off as play comes back after the stage card (frame 770: src/experiments/clip-moments.ts).
    clip: { from: 254, pads: [[600, RIGHT]], show: [756, 846], poster: 800, band: [8, 224], compare: true, labelsBelow: true, caption: KNOWN },
  },
  {
    id: 'immortal',
    of: ['immortal'],
    name: 'No hit kills',
    gives: 'The fire rings and pots, the monkeys on the rope, the balls and the obstacles pass through Charlie. A fall still costs a life: off the ball, the horse or the trapeze.',
    game: 'Anything Charlie touches on his way costs a life.',
    // Stage 1, Right held: the lion runs into the first fire ring at frame 395 (clip-moments.ts).
    clip: { from: 254, pads: [[400, RIGHT]], show: [355, 480], poster: 440, band: [8, 224], compare: true, labelsBelow: true, caption: KNOWN },
  },
  {
    id: 'time',
    of: ['time'],
    name: 'The bonus never counts down',
    gives: 'The bonus on the status bar stays where it is, so time never runs out.',
    game: 'The bonus drops 10 every 16 frames; at nothing Charlie loses a life.',
    // Stage 2 standing on the tightrope's start: the status bar's bonus is what the clip is about.
    clip: { from: 3301, pads: [[200, 0]], show: [3310, 3470], poster: 3460, band: [8, 72], compare: true, caption: KNOWN },
  },
  {
    id: 'jump',
    of: ['jump-high'],
    name: 'Jumps higher',
    gives: 'Charlie jumps 86-92 px up for 51-54, on the lion, the balls and the horse. The tightrope’s jump is left as it is: from the rope it would leave the screen.',
    game: 'He jumps 51-54 px.',
    clip: {
      from: 254,
      pads: [[30, 0], [2, A], [90, 0]],
      show: [284, 360],
      poster: 316,
      band: [44, 180],
      cols: [16, 112],
      variants: [[], ['jump-high']],
      side: true,
      labels: ['the game', '×1.7'],
    },
  },
];
const GROUP_OF: Record<string, string> = { start: 'Stages', lives: 'Charlie', immortal: 'Charlie', time: 'Charlie', jump: 'Charlie' };
const GROUPS = ['Stages', 'Charlie', 'Other'];

const byId = new Map(cheats.map((c) => [c.id, c]));
const movie = readMovie();
const rom = parseRom(romFile());

/** The run's state after movie frame n (1-based), kept as the clips ask for them. */
const states = new Map<number, CoreState>();
function stateAt(n: number): CoreState {
  const s = states.get(n);
  if (s) return s;
  const core = new Core(rom);
  for (let i = 0; i < n; i++) {
    core.buttons = movie[i].buttons;
    core.runFrame();
  }
  states.set(n, core.save());
  return core.save();
}

/** The frames of a clip: the run to `from`, the codes on, the pads, the core's pictures (256 × 240 RGB). */
function frames(c: Clip, on: string[], each: (f: number, px: Int32Array) => void) {
  const core = new Core(rom);
  core.load(stateAt(c.from));
  (core as unknown as { render: boolean }).render = true;
  gameGenie(core, on.flatMap((id) => byId.get(id)!.genie).map(decode));
  const pads: number[] = [];
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++) pads.push(b);
  const screen = (core as unknown as { screen: Uint8Array }).screen;
  for (let f = c.from + 1, t = 0; f <= c.show[1]; f++, t++) {
    const b = pads[t] ?? 0;
    core.buttons = b < 0 ? movie[f - 1].buttons : b;
    core.runFrame();
    if (f >= c.show[0]) {
      const px = new Int32Array(256 * 240);
      for (let i = 0; i < px.length; i++) px[i] = NES_RGB[screen[i] & 0x3f];
      each(f, px);
    }
  }
}

const rgb = (px: Int32Array, scale: number, W: number, H: number) => {
  const b = Buffer.alloc(W * scale * H * scale * 3);
  for (let y = 0; y < H * scale; y++)
    for (let x = 0; x < W * scale; x++) {
      const p = px[((y / scale) | 0) * W + ((x / scale) | 0)];
      const o = (y * W * scale + x) * 3;
      b[o] = (p >> 16) & 0xff;
      b[o + 1] = (p >> 8) & 0xff;
      b[o + 2] = p & 0xff;
    }
  return b;
};

const rows: Record<string, unknown>[] = [];
for (const h of HACKS) {
  const cs = h.of.map((id) => byId.get(id)!);
  const row: Record<string, unknown> = {
    id: h.id,
    group: GROUP_OF[h.id] ?? 'Other',
    name: h.name,
    gives: h.gives,
    game: h.game,
    needs: [],
    codes: cs.map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), genie: c.genie })),
  };
  const c = h.clip;
  const gap = 2;
  const cols = c?.cols?.[1] ?? 256;
  const runs = c ? (c.variants ?? (c.compare ? [[], h.of] : [h.of])) : [];
  const n = runs.length;
  const W = c?.side ? n * cols + (n - 1) * gap : cols;
  const H = c ? (c.side ? c.band[1] : n * c.band[1] + (n - 1) * gap) : 0;
  if (c && (!only || only.includes(h.id))) {
    const scale = 2;
    const [left] = c.cols ?? [0, 256];
    const cut = (px: Int32Array) => {
      const o = new Int32Array(cols * c.band[1]);
      for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) o[y * cols + x] = px[(c.band[0] + y) * 256 + left + x];
      return o;
    };
    const shots = runs.map((on) => {
      const list: Int32Array[] = [];
      let poster = new Int32Array(0);
      frames(c, on, (f, px) => {
        list.push(cut(px));
        if (f === c.poster) poster = cut(px);
      });
      return { list, poster };
    });
    const lay = (parts: Int32Array[]) => {
      const o = new Int32Array(W * H).fill(0x9090a0);
      parts.forEach((p, k) => {
        for (let y = 0; y < c.band[1]; y++)
          for (let x = 0; x < cols; x++) {
            const X = c.side ? k * (cols + gap) + x : x;
            const Y = c.side ? y : k * (c.band[1] + gap) + y;
            o[Y * W + X] = p[y * cols + x];
          }
      });
      return o;
    };
    writeFileSync(resolve(out, `${h.id}.png`), encodePng(lay(shots.map((s) => s.poster)), W, H, 1));
    const ff = spawnSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W * scale}x${H * scale}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`)],
      { input: Buffer.concat(shots[0].list.map((_, i) => rgb(lay(shots.map((s) => s.list[i])), scale, W, H))), maxBuffer: 1 << 30 },
    );
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames`);
  }
  if (c)
    Object.assign(row, {
      clip: `${h.id}.mp4`,
      poster: `${h.id}.png`,
      width: W,
      height: H,
      ...(c.caption ? { caption: c.caption } : {}),
      ...(n > 1
        ? {
            panes: (c.labels ?? ['the game', 'with it']).map((label, k) => {
              const leftPct = c.side ? (100 * k * (cols + gap)) / W : 0;
              const at = c.side ? 0 : (100 * (c.labelsBelow ? n - 1 - k : k) * (c.band[1] + gap)) / H;
              return { label, left: leftPct, ...(c.labelsBelow ? { bottom: at } : { top: at }) };
            }),
          }
        : {}),
    });
  rows.push(row);
}

/** Each stage's start as its code begins it: the run's own title presses (to frame 12), then nothing. */
const STAGE_STILLS = [
  ['stage-2', 'stage 2 — the tightrope'],
  ['stage-3', 'stage 3 — the balls'],
  ['stage-4', 'stage 4 — the horse'],
  ['stage-5', 'stage 5 — the trapeze'],
] as const;
if (!only || only.includes('start')) {
  for (const [id] of STAGE_STILLS) {
    const core = new Core(rom);
    (core as unknown as { render: boolean }).render = true;
    gameGenie(core, byId.get(id)!.genie.map(decode));
    for (let f = 0; f < 300; f++) {
      core.buttons = f < 12 ? movie[f].buttons : 0;
      core.runFrame();
    }
    const screen = (core as unknown as { screen: Uint8Array }).screen;
    const px = new Int32Array(256 * 224);
    for (let i = 0; i < px.length; i++) px[i] = NES_RGB[screen[8 * 256 + i] & 0x3f];
    writeFileSync(resolve(out, `${id}.png`), encodePng(px, 256, 224, 1));
  }
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: STAGE_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 224 })) });

writeFileSync(
  resolve(out, 'hacks.json'),
  JSON.stringify(
    {
      game: 'Circus Charlie',
      for: 'the Japanese cartridge',
      fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code. For the Japanese cartridge, Circus Charlie (J).',
      hacks: [...rows].sort((p, q) => GROUPS.indexOf(String(p.group)) - GROUPS.indexOf(String(q.group))),
    },
    null,
    1,
  ) + '\n',
);
console.log(`out: ${out}`);
